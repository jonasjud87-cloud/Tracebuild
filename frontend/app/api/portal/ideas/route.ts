import { done, errorResponse, loadRadar, requirePortal } from "@/lib/ideas/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requirePortal();
  if (!auth.ok) return auth.res;
  try {
    return done(await loadRadar(auth.ctx));
  } catch (e) {
    return errorResponse(e);
  }
}
