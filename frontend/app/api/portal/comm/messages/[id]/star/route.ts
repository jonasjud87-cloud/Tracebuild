import { NextRequest } from "next/server";
import { done, fail, getParticipant, requirePortal } from "@/lib/comm/server";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requirePortal();
  if (!auth.ok) return auth.res;
  const { ctx } = auth;
  const { data: msg } = await ctx.admin.from("comm_messages").select("id, conversation_id, deleted_at").eq("id", params.id).maybeSingle();
  const row = msg as { id: string; conversation_id: string; deleted_at: string | null } | null;
  if (!row || !(await getParticipant(ctx, row.conversation_id))) return fail("Nachricht nicht gefunden.", 404);
  let raw: Record<string, unknown> = {};
  try {
    raw = (await request.json()) as Record<string, unknown>;
  } catch {}
  const value = raw.value !== false;
  if (value && !row.deleted_at) {
    await ctx.admin.from("comm_stars").upsert({ user_id: ctx.id, message_id: params.id }, { onConflict: "user_id,message_id" });
  } else {
    await ctx.admin.from("comm_stars").delete().eq("user_id", ctx.id).eq("message_id", params.id);
  }
  return done({ starred: value && !row.deleted_at });
}
