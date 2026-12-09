import { done, loadTeam, requirePortal } from "@/lib/team/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requirePortal();
  if (!auth.ok) return auth.res;
  return done(await loadTeam(auth.ctx));
}
