import { done, loadArchitectMetrics, requirePortal } from "@/lib/products/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requirePortal();
  if (!auth.ok) return auth.res;
  return done(await loadArchitectMetrics(auth.ctx));
}
