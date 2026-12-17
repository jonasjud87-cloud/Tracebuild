import { waitUntil } from "@vercel/functions";
import { createIdeaDeps } from "@/lib/ideas/deps";
import { authorizeIdeaAction } from "@/lib/ideas/raters";
import { advanceRun, startRun } from "@/lib/ideas/run";
import { done, errorResponse, fail, requirePortal } from "@/lib/ideas/server";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** «Lauf jetzt starten». Nur Admins. */
export async function POST() {
  const startedAt = Date.now();
  const auth = await requirePortal();
  if (!auth.ok) return auth.res;
  const { ctx } = auth;
  if (!authorizeIdeaAction(ctx.email, "admin")) return fail("Nur Admins dürfen Läufe starten.", 403);
  try {
    const deps = createIdeaDeps(ctx.admin);
    const started = await startRun(deps, "manuell", ctx.id);
    if (!started.ok) {
      return fail(started.reason === "woche_erledigt" ? "Diese Woche gab es schon einen erfolgreichen Lauf. Der nächste startet ab Montag." : "Es läuft bereits ein Lauf.", 409);
    }
    const runId = started.runId;
    waitUntil(
      advanceRun(deps, runId, startedAt + 270_000).catch((e) => {
        console.error("Ideen-Lauf", runId, e instanceof Error ? e.name : "unbekannt");
      }),
    );
    return done({ runId }, 202);
  } catch (e) {
    return errorResponse(e);
  }
}
