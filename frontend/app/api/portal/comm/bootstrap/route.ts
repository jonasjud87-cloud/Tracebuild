import { done, loadConversations, requirePortal, syncTeam } from "@/lib/comm/server";
import type { CommBootstrap } from "@/lib/comm/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requirePortal();
  if (!auth.ok) return auth.res;
  const { ctx } = auth;
  const team = await syncTeam(ctx);
  const me = team.find((m) => m.id === ctx.id);
  if (!me) return done<CommBootstrap | null>(null, 500);
  await ctx.admin.from("comm_members").update({ last_seen_at: new Date().toISOString() }).eq("user_id", ctx.id);
  const conversations = await loadConversations(ctx);
  return done<CommBootstrap>({ me, team, conversations });
}
