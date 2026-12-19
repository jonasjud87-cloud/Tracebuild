import { depsFor, done, errorResponse, requireAutomationAdmin } from "@/lib/automations/server";

export const dynamic = "force-dynamic";

/** Auswahl im Formular: nur ID und Name. */
export async function GET() {
  const auth = await requireAutomationAdmin();
  if (!auth.ok) return auth.res;
  try {
    return done({ customers: await depsFor(auth.ctx).store.listCustomers() });
  } catch (e) {
    return errorResponse(e);
  }
}
