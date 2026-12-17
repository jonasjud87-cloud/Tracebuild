/** Serverseitige Loader und Aktionen des Ideen-Radars für die Portal-Routen. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { done, fail, requirePortal, type PortalCtx } from "@/lib/comm/server";
import { insertProduct } from "@/lib/products/server";
import { validateProduct } from "@/lib/products/validate";
import { isMissingSchema } from "@/lib/supabase/schema-errors";
import { adoptWithRollback } from "./adopt";
import { IDEA_COLUMNS, RATING_COLUMNS, sumCosts, toCard, toDetail, toRunView, type IdeaRow, type PlanDbRow, type RatingRow } from "./mapping";
import { chunkForIn, fetchAllRows } from "./paging";
import { authorizeIdeaAction, raterFor, raterLabel, REQUIRED_KEYS } from "./raters";
import { jokerAllowed, type RatingInput } from "./ratings";
import { archiveNote, decideRoute } from "./routing";
import { redditConfigured } from "./sources/reddit";
import { readSettings, RUN_COLUMNS, supabaseIdeaStore } from "./store";
import type { RunRow } from "./store-types";
import { monthStartZurich } from "./time";
import type { IdeaDetailView, IdeaSource, IdeaStatus, Me, RadarSummary, SettingsView } from "./types";

export { done, fail, requirePortal };
export type { PortalCtx };

/** DB-Fehler als Ausnahme; die Route entscheidet zwischen 503 (Migration fehlt) und 500. */
export class IdeaDbError extends Error {}

function check(error: { message: string } | null): void {
  if (error) throw new IdeaDbError(error.message);
}

export function errorResponse(e: unknown) {
  const msg = e instanceof Error ? e.message : "";
  if (isMissingSchema(msg)) return fail("Migration Ideen-Radar fehlt.", 503);
  console.error("Ideen-Radar", e instanceof Error ? e.name : "unbekannt");
  return fail("Interner Fehler.", 500);
}

export function meOf(ctx: PortalCtx): Me {
  const r = raterFor(ctx.email);
  return { canRate: r !== null, personKey: r?.key ?? null, isAdmin: authorizeIdeaAction(ctx.email, "admin") };
}

export async function monthCost(admin: SupabaseClient, now = new Date()) {
  const since = monthStartZurich(now).toISOString();
  const rows = await fetchAllRows<{ kind: string; cost_usd: number | null; reserved_usd: number }>((from, to) =>
    admin.from("hub_idea_ai_calls").select("kind, cost_usd, reserved_usd").gte("created_at", since).order("id").range(from, to),
  );
  return sumCosts(rows);
}

/** Joker dieser Person im laufenden Zürcher Monat, ohne die angegebene Idee. */
export async function jokersUsed(admin: SupabaseClient, personKey: string, now = new Date(), excludeIdeaId?: string): Promise<number> {
  let q = admin.from("hub_idea_ratings").select("idea_id").eq("person_key", personKey).eq("joker", true).gte("joker_at", monthStartZurich(now).toISOString());
  if (excludeIdeaId) q = q.neq("idea_id", excludeIdeaId);
  const { data, error } = await q;
  check(error);
  return (data ?? []).length;
}

async function lastRun(admin: SupabaseClient) {
  const { data, error } = await admin.from("hub_idea_runs").select(RUN_COLUMNS).order("created_at", { ascending: false }).limit(1).maybeSingle();
  check(error);
  return toRunView((data as RunRow | null) ?? null);
}

export async function loadRadar(ctx: PortalCtx): Promise<RadarSummary> {
  const me = meOf(ctx);
  const { data, error } = await ctx.admin.from("hub_ideas").select(IDEA_COLUMNS).order("created_at", { ascending: false }).limit(300);
  check(error);
  const rows = (data ?? []) as IdeaRow[];
  const ids = rows.map((r) => r.id);
  let ratings: RatingRow[] = [];
  const evidenceCount = new Map<string, number>();
  if (ids.length) {
    const parts = chunkForIn(ids);
    const [rt, ev] = await Promise.all([
      Promise.all(parts.map((part) => fetchAllRows<RatingRow>((from, to) => ctx.admin.from("hub_idea_ratings").select(RATING_COLUMNS).in("idea_id", part).order("id").range(from, to)))),
      Promise.all(parts.map((part) => fetchAllRows<{ idea_id: string }>((from, to) => ctx.admin.from("hub_idea_evidence").select("idea_id").in("idea_id", part).order("id").range(from, to)))),
    ]);
    ratings = rt.flat();
    for (const e of ev.flat()) evidenceCount.set(e.idea_id, (evidenceCount.get(e.idea_id) ?? 0) + 1);
  }
  const [settings, cost, run, jokers] = await Promise.all([
    readSettings(ctx.admin),
    monthCost(ctx.admin),
    lastRun(ctx.admin),
    me.personKey ? jokersUsed(ctx.admin, me.personKey) : Promise.resolve(0),
  ]);
  return {
    ideas: rows.map((r) => toCard(r, ratings, evidenceCount.get(r.id) ?? 0, me.personKey)),
    me,
    budget: { set: settings.monthlyBudgetUsd !== null, spent: cost.total, limit: settings.monthlyBudgetUsd },
    lastRun: run,
    jokersUsed: jokers,
  };
}

/** Ideen im Status neu, bei denen die eigene Person in der laufenden Runde noch nicht gestimmt hat. */
export async function countToRate(ctx: PortalCtx): Promise<number> {
  const key = raterFor(ctx.email)?.key;
  if (!key) return 0;
  const { data, error } = await ctx.admin.from("hub_ideas").select("id, round").eq("status", "neu").limit(500);
  check(error);
  const rows = (data ?? []) as { id: string; round: number }[];
  if (!rows.length) return 0;
  const done = new Set<string>();
  for (const part of chunkForIn(rows.map((r) => r.id))) {
    const { data: mine, error: rErr } = await ctx.admin.from("hub_idea_ratings").select("idea_id, round").eq("person_key", key).in("idea_id", part);
    check(rErr);
    for (const m of (mine ?? []) as { idea_id: string; round: number }[]) done.add(`${m.idea_id}:${m.round}`);
  }
  return rows.filter((r) => !done.has(`${r.id}:${r.round}`)).length;
}

export async function loadIdeaDetail(ctx: PortalCtx, id: string): Promise<IdeaDetailView | null> {
  const { data, error } = await ctx.admin.from("hub_ideas").select(IDEA_COLUMNS).eq("id", id).maybeSingle();
  check(error);
  if (!data) return null;
  const row = data as IdeaRow;
  const me = meOf(ctx);
  const [rt, ev, pl, prod, jokers] = await Promise.all([
    ctx.admin.from("hub_idea_ratings").select(RATING_COLUMNS).eq("idea_id", id).eq("round", row.round),
    ctx.admin.from("hub_idea_evidence").select("source, url, title, mentions").eq("idea_id", id).order("mentions", { ascending: false }).limit(50),
    ctx.admin.from("hub_idea_plans").select("stage, plan, error, attempts, lease_until, research_urls, updated_at").eq("idea_id", id).maybeSingle(),
    row.product_id ? ctx.admin.from("hub_products").select("slug").eq("id", row.product_id).maybeSingle() : Promise.resolve({ data: null, error: null }),
    me.personKey ? jokersUsed(ctx.admin, me.personKey) : Promise.resolve(0),
  ]);
  check(rt.error);
  check(ev.error);
  check(pl.error);
  const detail = toDetail({
    row,
    ratings: (rt.data ?? []) as RatingRow[],
    evidence: (ev.data ?? []) as { source: IdeaSource; url: string; title: string; mentions: number }[],
    plan: (pl.data as PlanDbRow | null) ?? null,
    productSlug: (prod.data as { slug: string } | null)?.slug ?? null,
    viewerKey: me.personKey,
    jokersUsed: jokers,
    now: new Date(),
  });
  return { ...detail, me };
}

export async function loadSettingsView(ctx: PortalCtx): Promise<SettingsView> {
  const [settings, cost, run] = await Promise.all([readSettings(ctx.admin), monthCost(ctx.admin), lastRun(ctx.admin)]);
  return {
    settings,
    canEdit: authorizeIdeaAction(ctx.email, "admin"),
    monthCost: cost.total,
    costByKind: cost.byKind,
    lastRun: run,
    redditConfigured: redditConfigured(process.env),
  };
}

export type RatingOutcome =
  | { ok: true; elaborateIdeaId: string | null }
  | { ok: false; status: number; error: string };

/** Stimme speichern und, sobald alle Personen gestimmt haben, idempotent routen. */
export async function submitRating(ctx: PortalCtx, ideaId: string, input: RatingInput): Promise<RatingOutcome> {
  const rater = raterFor(ctx.email);
  if (!rater) return { ok: false, status: 403, error: "Du kannst lesen, aber nicht bewerten." };
  const { data: ideaData, error } = await ctx.admin.from("hub_ideas").select("id, status, round").eq("id", ideaId).maybeSingle();
  check(error);
  if (!ideaData) return { ok: false, status: 404, error: "Idee nicht gefunden." };
  const idea = ideaData as { id: string; status: IdeaStatus; round: number };
  if (idea.status !== "neu") return { ok: false, status: 409, error: "Idee ist bereits weitergeleitet." };

  const { data: ownData, error: ownErr } = await ctx.admin
    .from("hub_idea_ratings")
    .select("joker, joker_at")
    .eq("idea_id", ideaId)
    .eq("round", idea.round)
    .eq("person_key", rater.key)
    .maybeSingle();
  check(ownErr);
  const own = ownData as { joker: boolean; joker_at: string | null } | null;
  const now = new Date();
  if (input.joker) {
    const used = await jokersUsed(ctx.admin, rater.key, now, ideaId);
    if (!jokerAllowed(used, true, own?.joker === true)) return { ok: false, status: 409, error: "Joker-Limit erreicht (2 pro Monat)." };
  }
  const { error: upErr } = await ctx.admin.from("hub_idea_ratings").upsert(
    {
      idea_id: ideaId,
      round: idea.round,
      person_key: rater.key,
      user_id: ctx.id,
      problem: input.problem,
      markt: input.markt,
      machbarkeit: input.machbarkeit,
      comment: input.comment,
      joker: input.joker,
      joker_at: input.joker ? (own?.joker && own.joker_at ? own.joker_at : now.toISOString()) : null,
      updated_at: now.toISOString(),
    },
    { onConflict: "idea_id,round,person_key" },
  );
  check(upErr);

  const [{ data: all, error: allErr }, settings] = await Promise.all([
    ctx.admin.from("hub_idea_ratings").select(RATING_COLUMNS).eq("idea_id", ideaId).eq("round", idea.round),
    readSettings(ctx.admin),
  ]);
  check(allErr);
  const routingRows = ((all ?? []) as RatingRow[]).map((r) => ({
    personKey: r.person_key,
    label: raterLabel(r.person_key),
    problem: r.problem,
    markt: r.markt,
    machbarkeit: r.machbarkeit,
    joker: r.joker,
    comment: r.comment,
  }));
  const decision = decideRoute(routingRows, REQUIRED_KEYS, { high: settings.highThreshold, low: settings.lowThreshold, autoElaborate: settings.autoElaborate });
  if (!decision.complete) return { ok: true, elaborateIdeaId: null };

  // Automatisch ausarbeiten läuft über «bereit» und dieselbe Anforderung wie der Knopf (legt den Plan an).
  const target: IdeaStatus = decision.status === "ausarbeitung" ? "bereit_zur_ausarbeitung" : decision.status;
  const { data: routed, error: rErr } = await ctx.admin
    .from("hub_ideas")
    .update({
      status: target,
      routed_at: now.toISOString(),
      routed_reason: decision.reason,
      updated_at: now.toISOString(),
      ...(decision.reason === "tief" ? { archive_note: archiveNote(routingRows) || null } : {}),
    })
    .eq("id", ideaId)
    .eq("status", "neu")
    .eq("round", idea.round)
    .select("id");
  check(rErr);
  if (!routed?.length || decision.status !== "ausarbeitung") return { ok: true, elaborateIdeaId: null };
  const requested = await supabaseIdeaStore(ctx.admin).requestElaboration(ideaId, null);
  return { ok: true, elaborateIdeaId: requested ? ideaId : null };
}

export type AdoptOutcome = { ok: true; slug: string } | { ok: false; status: number; error: string };

const ADOPTABLE: IdeaStatus[] = ["plan_fertig", "bereit_zur_ausarbeitung", "backlog"];

export async function adoptIdea(ctx: PortalCtx, ideaId: string): Promise<AdoptOutcome> {
  const { data, error } = await ctx.admin.from("hub_ideas").select("id, title, summary, target_group, status, product_id").eq("id", ideaId).maybeSingle();
  check(error);
  if (!data) return { ok: false, status: 404, error: "Idee nicht gefunden." };
  const idea = data as { id: string; title: string; summary: string | null; target_group: string | null; status: IdeaStatus; product_id: string | null };
  if (!ADOPTABLE.includes(idea.status) || idea.product_id) return { ok: false, status: 409, error: "Idee kann nicht übernommen werden." };

  const { data: claimed, error: cErr } = await ctx.admin
    .from("hub_ideas")
    .update({ status: "uebernommen", updated_at: new Date().toISOString() })
    .eq("id", ideaId)
    .eq("status", idea.status)
    .is("product_id", null)
    .select("id");
  check(cErr);
  if (!claimed?.length) return { ok: false, status: 409, error: "Idee wurde gerade geändert." };

  const product = await adoptWithRollback({
    insertProduct: async () => {
      const v = validateProduct(
        {
          name: idea.title.slice(0, 80),
          tagline: (idea.target_group ?? "").slice(0, 160) || undefined,
          description: (idea.summary ?? "").slice(0, 2000) || undefined,
          phase: "idee",
        },
        false,
      );
      return v.ok ? await insertProduct(ctx, v.value) : null;
    },
    link: async (productId) => {
      const r = await ctx.admin.from("hub_ideas").update({ product_id: productId }).eq("id", ideaId).eq("status", "uebernommen").is("product_id", null).select("id");
      check(r.error);
      return Boolean(r.data?.length);
    },
    removeProduct: async (productId) => {
      const r = await ctx.admin.from("hub_products").delete().eq("id", productId);
      check(r.error);
    },
    // Nach dem Löschen ist product_id wieder NULL (on delete set null).
    revertStatus: async () => {
      const r = await ctx.admin.from("hub_ideas").update({ status: idea.status }).eq("id", ideaId).eq("status", "uebernommen").is("product_id", null);
      check(r.error);
    },
  });
  if (!product) return { ok: false, status: 500, error: "Produkt konnte nicht angelegt werden." };
  return { ok: true, slug: product.slug };
}
