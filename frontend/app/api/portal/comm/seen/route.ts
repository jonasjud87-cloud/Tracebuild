import { done, requirePortal } from "@/lib/comm/server";

export const dynamic = "force-dynamic";

export async function POST() {
  const auth = await requirePortal();
  if (!auth.ok) return auth.res;
  const { ctx } = auth;
  await ctx.admin.from("comm_members").update({ last_seen_at: new Date().toISOString() }).eq("user_id", ctx.id);
  return done({ ok: true });
}
