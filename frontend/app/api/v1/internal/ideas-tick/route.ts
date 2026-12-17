import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { logAudit } from "@/lib/auditLog";
import { createIdeaDeps } from "@/lib/ideas/deps";
import { advanceElaboration } from "@/lib/ideas/elaborate";
import { advanceRun, startRun } from "@/lib/ideas/run";
import { cronSettled, leaseExpired, nextAction, weekStartZurich, type TickAction } from "@/lib/ideas/tick";
import { createAdminClient } from "@/lib/supabase/admin";
import { isMissingSchema } from "@/lib/supabase/schema-errors";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

// Kopie aus norm-watch/route.ts; gemeinsam auslagern wäre ein Nebenbei-Refactoring.
function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET ?? "";
  if (secret.length < 32) return false;
  const given = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Täglicher Tick: höchstens ein Lauf und eine Ausarbeitung. Ohne offene Arbeit nur Lesezugriffe. */
export async function GET(request: Request) {
  if (!authorized(request)) return NextResponse.json({ ok: false }, { status: 401 });
  const startedAt = Date.now();
  const deadline = startedAt + 270_000;
  const admin = createAdminClient();
  const deps = createIdeaDeps(admin);
  const actions: TickAction[] = [];
  const counts: Record<string, string> = {};
  try {
    const now = new Date();
    const [active, weekRuns, plans] = await Promise.all([
      deps.store.activeRun(),
      deps.store.runsOfWeek(weekStartZurich(now)),
      deps.store.openPlans(),
    ]);
    const first = nextAction({ now, activeRun: active ? { leaseUntil: active.lease_until } : null, cronRunThisWeek: cronSettled(weekRuns), openPlans: plans.map((p) => ({ leaseUntil: p.lease_until })) });
    actions.push(first);

    if (first === "start_cron_run") {
      const s = await startRun(deps, "cron", null);
      if (s.ok) counts.run = (await advanceRun(deps, s.runId, deadline)).status;
      else counts.run = s.reason;
    } else if (first === "advance_run" && active) {
      counts.run = (await advanceRun(deps, active.id, deadline)).status;
    }

    const open = plans.find((p) => leaseExpired(p.lease_until, new Date()));
    if (open && first !== "idle") {
      if (first !== "advance_plan") actions.push("advance_plan");
      counts.plan = (await advanceElaboration(deps, open.idea_id, deadline)).status;
    }

    await logAudit(admin, {
      orgId: null,
      actorId: "00000000-0000-0000-0000-000000000000",
      actorEmail: "cron@tracebuild",
      action: "ideas_tick",
      meta: { actions, ...counts },
    });
    return NextResponse.json({ ok: true, action: actions.join(","), counts });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    // Ohne Migration kein Fehlerlog bei jedem Tick.
    if (isMissingSchema(msg)) return NextResponse.json({ ok: true, action: "migration_fehlt" });
    console.error("ideas-tick", e instanceof Error ? e.name : "unbekannt");
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
