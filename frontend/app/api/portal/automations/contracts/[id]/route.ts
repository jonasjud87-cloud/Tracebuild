import { assertId, depsFor, done, errorResponse, fail, requireAutomationAdmin } from "@/lib/automations/server";
import type { ContractView } from "@/lib/automations/types";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: { id: string } }) {
  const auth = await requireAutomationAdmin();
  if (!auth.ok) return auth.res;
  try {
    assertId(params.id);
    const c = await depsFor(auth.ctx).store.contractById(params.id);
    if (!c) return fail("Vertrag nicht gefunden.", 404);
    return done<ContractView>({ id: c.id, title: c.title, body: c.body, templateVersion: c.template_version, createdAt: c.created_at });
  } catch (e) {
    return errorResponse(e);
  }
}
