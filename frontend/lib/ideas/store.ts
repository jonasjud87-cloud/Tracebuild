/** IdeaStore und Ledger über den Service-Client. Nur serverseitig verwenden. DB-Fehler werfen. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { interpretReserve } from "./budget";
import type { Ledger, SettlePatch } from "./model";
import { chunkForIn } from "./paging";
import { DEFAULT_SOURCES, toSettings, type SettingsRow } from "./settings";
import type { NormalizedSignal } from "./sources/collect";
import type { EvidenceInput, IdeaForPlan, IdeaStore, NewIdea, PlanPatch, PlanRow, RunPatch, RunRow, SignalRow, WeekRun } from "./store-types";
import type { IdeaSettings, IdeaStatus } from "./types";

type DbError = { message: string; code?: string } | null;

function check(error: DbError, what: string): void {
  if (error) throw new Error(`${what}: ${error.message}`);
}

export const RUN_COLUMNS = "id, kind, week_start, stage, status, lease_id, lease_until, counts, note, error, created_at, finished_at";
const PLAN_COLUMNS = "id, idea_id, stage, research_text, research_urls, research_partial, plan, error, attempts, lease_id, lease_until";
const SETTINGS_COLUMNS = "profile_text, keywords, subreddits, se_sites, sources, high_threshold, low_threshold, auto_elaborate, monthly_budget_usd, ideas_per_run";

export const FALLBACK_SETTINGS: IdeaSettings = {
  profileText: "",
  keywords: [],
  subreddits: [],
  seSites: [],
  sources: { ...DEFAULT_SOURCES },
  highThreshold: 8,
  lowThreshold: 4,
  autoElaborate: false,
  monthlyBudgetUsd: null,
  ideasPerRun: 10,
};

export async function readSettings(admin: SupabaseClient): Promise<IdeaSettings> {
  const { data, error } = await admin.from("hub_idea_settings").select(SETTINGS_COLUMNS).eq("id", true).maybeSingle();
  check(error, "Einstellungen");
  return data ? toSettings(data as SettingsRow) : { ...FALLBACK_SETTINGS };
}

const chunks = <T,>(xs: readonly T[], size: number): T[][] => {
  const out: T[][] = [];
  for (let i = 0; i < xs.length; i += size) out.push(xs.slice(i, i + size));
  return out;
};

async function addEvidence(admin: SupabaseClient, ideaId: string, runId: string, evidence: readonly EvidenceInput[]): Promise<void> {
  const uniq = Array.from(new Map(evidence.map((e) => [e.url, e])).values());
  if (!uniq.length) return;
  const known = new Map<string, { id: string; url: string; mentions: number }>();
  for (const part of chunkForIn(uniq.map((e) => e.url))) {
    const { data, error } = await admin.from("hub_idea_evidence").select("id, url, mentions").eq("idea_id", ideaId).in("url", part);
    check(error, "Belege lesen");
    for (const r of (data ?? []) as { id: string; url: string; mentions: number }[]) known.set(r.url, r);
  }
  const fresh = uniq.filter((e) => !known.has(e.url)).map((e) => ({ idea_id: ideaId, run_id: runId, source: e.source, url: e.url, title: e.title.slice(0, 300) }));
  if (fresh.length) {
    const { error: insErr } = await admin.from("hub_idea_evidence").upsert(fresh, { onConflict: "idea_id,url", ignoreDuplicates: true });
    check(insErr, "Belege speichern");
  }
  for (const e of uniq) {
    const k = known.get(e.url);
    if (!k) continue;
    const { error: upErr } = await admin.from("hub_idea_evidence").update({ mentions: k.mentions + 1, run_id: runId }).eq("id", k.id);
    check(upErr, "Beleg zählen");
  }
}

async function bumpMentions(admin: SupabaseClient, ideaId: string, runId: string, by: number, extra: Record<string, unknown> = {}): Promise<void> {
  const { data, error } = await admin.from("hub_ideas").select("mentions").eq("id", ideaId).maybeSingle();
  check(error, "Idee lesen");
  if (!data) return;
  const { error: upErr } = await admin
    .from("hub_ideas")
    .update({ mentions: (data as { mentions: number }).mentions + by, last_run_id: runId, updated_at: new Date().toISOString(), ...extra })
    .eq("id", ideaId);
  check(upErr, "Idee aktualisieren");
}

export function supabaseIdeaStore(admin: SupabaseClient): IdeaStore {
  return {
    loadSettings: () => readSettings(admin),

    async insertRun(kind, weekStart, userId) {
      const { data, error } = await admin.from("hub_idea_runs").insert({ kind, week_start: weekStart, started_by: userId }).select("id").single();
      if (error?.code === "23505") return "conflict";
      check(error, "Lauf anlegen");
      return { id: (data as { id: string }).id };
    },
    async activeRun() {
      const { data, error } = await admin.from("hub_idea_runs").select(RUN_COLUMNS).eq("status", "laeuft").maybeSingle();
      check(error, "Lauf lesen");
      return (data as RunRow | null) ?? null;
    },
    async runsOfWeek(weekStart) {
      const { data, error } = await admin.from("hub_idea_runs").select("kind, status, note").eq("week_start", weekStart).limit(500);
      check(error, "Wochenläufe lesen");
      return (data ?? []) as WeekRun[];
    },
    async countWeekIdeas(weekStart) {
      const { data, error } = await admin.from("hub_idea_runs").select("id, created_at").eq("week_start", weekStart).order("created_at").limit(500);
      check(error, "Wochenläufe lesen");
      const runs = (data ?? []) as { id: string; created_at: string }[];
      let total = 0;
      for (const part of chunkForIn(runs.map((r) => r.id))) {
        const [created, revived] = await Promise.all([
          admin.from("hub_ideas").select("id", { count: "exact", head: true }).in("first_run_id", part),
          // Zeitgrenze: Früher wiederbelebte Ideen, die diese Woche nur neue Belege erhielten, zählen nicht.
          admin.from("hub_ideas").select("id", { count: "exact", head: true }).in("last_run_id", part).gte("revived_at", runs[0].created_at),
        ]);
        for (const r of [created, revived]) {
          check(r.error, "Wochenideen zählen");
          // Ohne Zahl lieber abbrechen als die Wochengrenze zu überschreiten.
          if (r.count === null) throw new Error("Wochenideen zählen: keine Anzahl");
          total += r.count;
        }
      }
      return total;
    },
    async claimRun(runId, leaseId, leaseUntil, now) {
      const { data, error } = await admin
        .from("hub_idea_runs")
        .update({ lease_id: leaseId, lease_until: leaseUntil })
        .eq("id", runId)
        .eq("status", "laeuft")
        .or(`lease_until.is.null,lease_until.lt.${now}`)
        .select(RUN_COLUMNS)
        .maybeSingle();
      check(error, "Lauf übernehmen");
      return (data as RunRow | null) ?? null;
    },
    async updateRun(runId, leaseId, patch: RunPatch) {
      const { error } = await admin.from("hub_idea_runs").update(patch).eq("id", runId).eq("lease_id", leaseId);
      check(error, "Lauf speichern");
    },
    async releaseRun(runId, leaseId) {
      const { error } = await admin.from("hub_idea_runs").update({ lease_id: null, lease_until: null }).eq("id", runId).eq("lease_id", leaseId);
      check(error, "Lauf freigeben");
    },

    async saveSignals(runId, signals: readonly NormalizedSignal[], now) {
      const known = new Map<string, { id: string; seen_count: number }>();
      for (const part of chunkForIn(signals.map((s) => s.urlKey))) {
        const { data, error } = await admin.from("hub_idea_signals").select("id, url_key, seen_count").in("url_key", part);
        check(error, "Signale lesen");
        for (const r of (data ?? []) as { id: string; url_key: string; seen_count: number }[]) known.set(r.url_key, r);
      }
      const row = (s: NormalizedSignal) => ({
        run_id: runId,
        source: s.source,
        url: s.url,
        url_key: s.urlKey,
        title: s.title,
        snippet: s.snippet,
        points: s.points,
        comments: s.comments,
        published_at: s.publishedAt,
        last_seen_at: now,
        prefilter: null,
        prefilter_reason: null,
      });
      const fresh = signals.filter((s) => !known.has(s.urlKey)).map(row);
      // Bekannte URL: Zähler +1 und im aktuellen Lauf mitlaufen lassen (ein Upsert statt vieler Updates).
      const seen = signals.filter((s) => known.has(s.urlKey)).map((s) => {
        const k = known.get(s.urlKey) as { id: string; seen_count: number };
        return { ...row(s), id: k.id, seen_count: k.seen_count + 1 };
      });
      if (fresh.length) {
        const { error } = await admin.from("hub_idea_signals").upsert(fresh, { onConflict: "url_key", ignoreDuplicates: true });
        check(error, "Signale speichern");
      }
      if (seen.length) {
        const { error } = await admin.from("hub_idea_signals").upsert(seen, { onConflict: "url_key" });
        check(error, "Signale aktualisieren");
      }
      return { inserted: fresh.length, updated: seen.length };
    },
    async purgeSignals(before) {
      const { error } = await admin.from("hub_idea_signals").delete().lt("last_seen_at", before);
      check(error, "Signale löschen");
    },
    async loadRunSignals(runId, onlyKept) {
      let q = admin.from("hub_idea_signals").select("id, source, url, title, snippet").eq("run_id", runId);
      if (onlyKept) q = q.eq("prefilter", "behalten");
      const { data, error } = await q.order("last_seen_at", { ascending: false }).limit(600);
      check(error, "Signale lesen");
      return (data ?? []) as SignalRow[];
    },
    async setPrefilter(runId, keep) {
      const { error } = await admin.from("hub_idea_signals").update({ prefilter: "verworfen", prefilter_reason: null }).eq("run_id", runId);
      check(error, "Vorfilter speichern");
      const entries = Array.from(keep.entries());
      for (const part of chunks(entries, 20)) {
        const results = await Promise.all(
          part.map(([id, reason]) => admin.from("hub_idea_signals").update({ prefilter: "behalten", prefilter_reason: reason.slice(0, 160) }).eq("id", id)),
        );
        for (const r of results) check(r.error, "Vorfilter speichern");
      }
    },

    async loadExistingIdeas(since, limit) {
      const { data, error } = await admin.from("hub_ideas").select("id, title, status").gte("created_at", since).order("created_at", { ascending: false }).limit(limit);
      check(error, "Ideen lesen");
      return (data ?? []) as { id: string; title: string; status: IdeaStatus }[];
    },
    async loadNegatives(limit) {
      const { data, error } = await admin
        .from("hub_ideas")
        .select("title, archive_note")
        .eq("status", "archiviert")
        .not("archive_note", "is", null)
        .order("routed_at", { ascending: false })
        .limit(limit);
      check(error, "Archiv lesen");
      return (data ?? []) as { title: string; archive_note: string | null }[];
    },
    async createIdea(runId, idea: NewIdea, evidence) {
      const { data, error } = await admin
        .from("hub_ideas")
        .insert({ ...idea, first_run_id: runId, last_run_id: runId, mentions: evidence.length })
        .select("id")
        .single();
      check(error, "Idee anlegen");
      await addEvidence(admin, (data as { id: string }).id, runId, evidence);
    },
    async reviveIdea(ideaId, runId, evidence, now) {
      const { data, error } = await admin.from("hub_ideas").select("round").eq("id", ideaId).eq("status", "backlog").maybeSingle();
      check(error, "Idee lesen");
      if (!data) return false;
      const round = (data as { round: number }).round;
      const { data: upd, error: upErr } = await admin
        .from("hub_ideas")
        .update({ status: "neu", round: round + 1, revived_at: now, last_run_id: runId, routed_at: null, routed_reason: null, updated_at: now })
        .eq("id", ideaId)
        .eq("status", "backlog")
        .eq("round", round)
        .select("id");
      check(upErr, "Idee wiederbeleben");
      if (!upd?.length) return false;
      await addEvidence(admin, ideaId, runId, evidence);
      await bumpMentions(admin, ideaId, runId, evidence.length);
      return true;
    },
    async attachEvidence(ideaId, runId, evidence) {
      await addEvidence(admin, ideaId, runId, evidence);
      await bumpMentions(admin, ideaId, runId, evidence.length);
    },

    async requestElaboration(ideaId, userId) {
      // Eine Transaktion in der Datenbank: nie «ausarbeitung» ohne fortsetzbaren Plan.
      const { data, error } = await admin.rpc("hub_idea_request_elaboration", { p_idea_id: ideaId, p_user_id: userId });
      check(error, "Ausarbeitung anfordern");
      return data === true;
    },
    async openPlans() {
      const { data, error } = await admin.from("hub_idea_plans").select("idea_id, lease_until").in("stage", ["recherche", "plan"]).limit(20);
      check(error, "Pläne lesen");
      const rows = (data ?? []) as { idea_id: string; lease_until: string | null }[];
      if (!rows.length) return [];
      const { data: ideas, error: iErr } = await admin.from("hub_ideas").select("id").in("id", rows.map((r) => r.idea_id)).eq("status", "ausarbeitung");
      check(iErr, "Ideen lesen");
      const ok = new Set(((ideas ?? []) as { id: string }[]).map((i) => i.id));
      return rows.filter((r) => ok.has(r.idea_id));
    },
    async claimPlan(ideaId, leaseId, leaseUntil, now) {
      const { data, error } = await admin
        .from("hub_idea_plans")
        .update({ lease_id: leaseId, lease_until: leaseUntil })
        .eq("idea_id", ideaId)
        .in("stage", ["recherche", "plan"])
        .or(`lease_until.is.null,lease_until.lt.${now}`)
        .select(PLAN_COLUMNS)
        .maybeSingle();
      check(error, "Plan übernehmen");
      return (data as PlanRow | null) ?? null;
    },
    async updatePlan(ideaId, leaseId, patch: PlanPatch) {
      const { error } = await admin.from("hub_idea_plans").update({ ...patch, updated_at: new Date().toISOString() }).eq("idea_id", ideaId).eq("lease_id", leaseId);
      check(error, "Plan speichern");
    },
    async releasePlan(ideaId, leaseId) {
      const { error } = await admin.from("hub_idea_plans").update({ lease_id: null, lease_until: null }).eq("idea_id", ideaId).eq("lease_id", leaseId);
      check(error, "Plan freigeben");
    },
    async loadIdeaForPlan(ideaId) {
      const { data, error } = await admin.from("hub_ideas").select("id, title, summary, target_group, why_now, segment, region, status").eq("id", ideaId).maybeSingle();
      check(error, "Idee lesen");
      if (!data) return null;
      const { data: ev, error: eErr } = await admin.from("hub_idea_evidence").select("title").eq("idea_id", ideaId).order("mentions", { ascending: false }).limit(20);
      check(eErr, "Belege lesen");
      return { idea: data as IdeaForPlan, evidence: (ev ?? []) as { title: string }[] };
    },
    async setIdeaStatus(ideaId, from, to) {
      const { data, error } = await admin.from("hub_ideas").update({ status: to, updated_at: new Date().toISOString() }).eq("id", ideaId).eq("status", from).select("id");
      check(error, "Status setzen");
      return Boolean(data?.length);
    },
  };
}

export function supabaseLedger(admin: SupabaseClient): Ledger {
  return {
    async reserve(a) {
      const { data, error } = await admin.rpc("hub_idea_reserve", {
        p_kind: a.kind,
        p_model: a.model,
        p_reserve_usd: a.reserveUsd,
        p_run_id: a.runId,
        p_idea_id: a.ideaId,
      });
      return interpretReserve(data, error);
    },
    async settle(callId, patch: SettlePatch) {
      const { error } = await admin.from("hub_idea_ai_calls").update(patch).eq("id", callId);
      // Scheitert die Buchung, zählt die Reserve weiter (Grenze hält). Nur Kurzmeldung loggen.
      if (error) console.error("Ideen-Kosten buchen fehlgeschlagen", callId);
    },
  };
}
