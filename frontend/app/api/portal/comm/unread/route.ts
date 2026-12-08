import { done, requirePortal } from "@/lib/comm/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requirePortal();
  if (!auth.ok) return auth.res;
  const { data } = await auth.ctx.admin.rpc("comm_unread_counts", { p_user: auth.ctx.id });
  const rows = (data ?? []) as { conversation_id: string; unread: number | string }[];
  const { data: muted } = await auth.ctx.admin.from("comm_participants").select("conversation_id").eq("user_id", auth.ctx.id).eq("muted", true);
  const mutedIds = new Set(((muted ?? []) as { conversation_id: string }[]).map((m) => m.conversation_id));
  const total = rows.filter((r) => !mutedIds.has(r.conversation_id)).reduce((sum, r) => sum + Number(r.unread), 0);
  return done({ total });
}
