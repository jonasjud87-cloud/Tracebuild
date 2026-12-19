import { NextRequest } from "next/server";
import { waitUntil } from "@vercel/functions";
import { createIdeaDeps } from "@/lib/ideas/deps";
import { advanceElaboration } from "@/lib/ideas/elaborate";
import { IDEA_ID_RE } from "@/lib/ideas/mapping";
import { authorizeIdeaAction } from "@/lib/ideas/raters";
import { done, errorResponse, fail, requirePortal } from "@/lib/ideas/server";
import { readSettings } from "@/lib/ideas/store";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

type Ctx = { params: { id: string } };

/** Ausarbeitung starten (bereit) oder idempotent fortsetzen (läuft, Lease abgelaufen). Nur Admins. */
export async function POST(_req: NextRequest, { params }: Ctx) {
  const startedAt = Date.now();
  const auth = await requirePortal();
  if (!auth.ok) return auth.res;
  const { ctx } = auth;
  if (!authorizeIdeaAction(ctx.email, "admin")) return fail("Nur Admins dürfen ausarbeiten.", 403);
  if (!IDEA_ID_RE.test(params.id)) return fail("Ungültige ID.", 400);
  try {
    const deps = createIdeaDeps(ctx.admin);
    const { data, error } = await ctx.admin.from("hub_ideas").select("status").eq("id", params.id).maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return fail("Idee nicht gefunden.", 404);
    let status = (data as { status: string }).status;
    if (status === "ausarbeitung") {
      // Teilschreibfehler am Ende einer Ausarbeitung: Status an die gespeicherte Stufe angleichen.
      const { data: plan, error: pErr } = await ctx.admin.from("hub_idea_plans").select("stage").eq("idea_id", params.id).maybeSingle();
      if (pErr) throw new Error(pErr.message);
      const stage = (plan as { stage: string } | null)?.stage ?? null;
      if (stage === "fertig") {
        await deps.store.setIdeaStatus(params.id, "ausarbeitung", "plan_fertig");
        return done({ stage: "fertig" });
      }
      if (stage === null || stage === "fehler") {
        if (!(await deps.store.setIdeaStatus(params.id, "ausarbeitung", "bereit_zur_ausarbeitung"))) return fail("Idee wurde gerade geändert.", 409);
        status = "bereit_zur_ausarbeitung";
      }
    }
    if (status === "bereit_zur_ausarbeitung") {
      const settings = await readSettings(ctx.admin);
      if (settings.monthlyBudgetUsd === null) return fail("Kein Monatsbudget gesetzt: KI-Schritte pausiert.", 402);
      const ok = await deps.store.requestElaboration(params.id, ctx.id);
      if (!ok) return fail("Idee wurde gerade geändert.", 409);
    } else if (status !== "ausarbeitung") {
      return fail("Idee ist nicht zur Ausarbeitung bereit.", 409);
    }
    const id = params.id;
    waitUntil(
      advanceElaboration(deps, id, startedAt + 270_000).catch((e) => {
        console.error("Ausarbeitung", id, e instanceof Error ? e.name : "unbekannt");
      }),
    );
    return done({ stage: "gestartet" }, 202);
  } catch (e) {
    return errorResponse(e);
  }
}
