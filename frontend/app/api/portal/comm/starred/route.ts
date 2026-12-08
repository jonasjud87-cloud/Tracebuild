import { MESSAGE_COLUMNS, done, hydrateMessages, requirePortal } from "@/lib/comm/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requirePortal();
  if (!auth.ok) return auth.res;
  const { ctx } = auth;
  const { data: stars } = await ctx.admin.from("comm_stars").select("message_id").eq("user_id", ctx.id).order("created_at", { ascending: false }).limit(200);
  const ids = ((stars ?? []) as { message_id: string }[]).map((s) => s.message_id);
  if (ids.length === 0) return done([]);
  const { data: mine } = await ctx.admin.from("comm_participants").select("conversation_id").eq("user_id", ctx.id);
  const allowed = ((mine ?? []) as { conversation_id: string }[]).map((m) => m.conversation_id);
  const { data: rows } = await ctx.admin.from("comm_messages").select(MESSAGE_COLUMNS).in("id", ids).in("conversation_id", allowed).is("deleted_at", null);
  const list = (rows ?? []) as Parameters<typeof hydrateMessages>[1];
  const messages = await hydrateMessages(ctx, list);
  const order = new Map(ids.map((id, i) => [id, i]));
  return done(messages.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0)));
}
