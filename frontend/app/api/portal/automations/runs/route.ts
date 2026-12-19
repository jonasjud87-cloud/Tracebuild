import { z } from "zod";
import { findAutomation } from "@/lib/automations/registry";
import { startRun, toRunView } from "@/lib/automations/runner";
import { auditRun, depsFor, done, errorResponse, readBody, requireAutomationAdmin } from "@/lib/automations/server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const HISTORY_LIMIT = 50;
const BODY = z.strictObject({
  key: z.string().min(1).max(60),
  input: z.record(z.string(), z.unknown()),
  idempotencyKey: z.uuid(),
  confirm: z.literal(true),
});

export async function GET() {
  const auth = await requireAutomationAdmin();
  if (!auth.ok) return auth.res;
  try {
    const rows = await depsFor(auth.ctx).store.listRuns(HISTORY_LIMIT);
    const now = new Date();
    return done({ runs: rows.map((r) => toRunView(r, findAutomation, now)) });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function POST(request: Request) {
  const auth = await requireAutomationAdmin();
  if (!auth.ok) return auth.res;
  const { ctx } = auth;
  try {
    const { key, input, idempotencyKey } = await readBody(request, BODY, "Ungültige Anfrage oder fehlende Bestätigung.");
    const { run, created } = await startRun(depsFor(ctx), { key, input, idempotencyKey, actor: ctx });
    if (created) await auditRun(ctx, "automation_run", run);
    return done(toRunView(run, findAutomation, new Date()), created ? 201 : 200);
  } catch (e) {
    return errorResponse(e);
  }
}
