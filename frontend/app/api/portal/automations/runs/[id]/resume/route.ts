import { findAutomation } from "@/lib/automations/registry";
import { resumeRun, toRunView } from "@/lib/automations/runner";
import { assertId, auditRun, depsFor, done, errorResponse, requireAutomationAdmin } from "@/lib/automations/server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(_request: Request, { params }: { params: { id: string } }) {
  const auth = await requireAutomationAdmin();
  if (!auth.ok) return auth.res;
  const { ctx } = auth;
  try {
    assertId(params.id);
    const run = await resumeRun(depsFor(ctx), params.id, ctx);
    await auditRun(ctx, "automation_resume", run);
    return done(toRunView(run, findAutomation, new Date()));
  } catch (e) {
    return errorResponse(e);
  }
}
