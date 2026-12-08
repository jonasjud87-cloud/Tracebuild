import { NextRequest } from "next/server";
import { done, fail, getParticipant, requirePortal } from "@/lib/comm/server";
import { isReactionEmoji } from "@/lib/comm/util";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requirePortal();
  if (!auth.ok) return auth.res;
  const { ctx } = auth;

  const { data: msg } = await ctx.admin.from("comm_messages").select("id, conversation_id, deleted_at").eq("id", params.id).maybeSingle();
  const row = msg as { id: string; conversation_id: string; deleted_at: string | null } | null;
  if (!row || !(await getParticipant(ctx, row.conversation_id))) return fail("Nachricht nicht gefunden.", 404);
  if (row.deleted_at) return fail("Auf gelöschte Nachrichten kann nicht reagiert werden.");

  let raw: Record<string, unknown>;
  try {
    raw = (await request.json()) as Record<string, unknown>;
  } catch {
    return fail("Ungültiger JSON-Body.");
  }
  const emoji = raw.emoji;
  if (!isReactionEmoji(emoji)) return fail("Ungültige Reaktion.");
  const { count } = await ctx.admin.from("comm_reactions").select("emoji", { count: "exact", head: true }).eq("message_id", params.id).eq("user_id", ctx.id);
  if ((count ?? 0) >= 12) return fail("Du kannst höchstens 12 Reaktionen pro Nachricht setzen.");

  const { data: existing } = await ctx.admin.from("comm_reactions").select("emoji").eq("message_id", params.id).eq("user_id", ctx.id).eq("emoji", emoji).maybeSingle();
  if (existing) {
    await ctx.admin.from("comm_reactions").delete().eq("message_id", params.id).eq("user_id", ctx.id).eq("emoji", emoji);
  } else {
    await ctx.admin.from("comm_reactions").insert({ message_id: params.id, conversation_id: row.conversation_id, user_id: ctx.id, emoji });
  }
  return done({ active: !existing });
}
