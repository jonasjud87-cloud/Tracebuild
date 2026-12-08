import { NextRequest } from "next/server";
import { done, fail, requirePortal } from "@/lib/comm/server";
import type { CommSearchHit } from "@/lib/comm/types";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await requirePortal();
  if (!auth.ok) return auth.res;
  const { ctx } = auth;

  const q = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 100);
  if (q.length < 2) return fail("Mindestens 2 Zeichen eingeben.");

  const { data: mine } = await ctx.admin.from("comm_participants").select("conversation_id").eq("user_id", ctx.id);
  const ids = ((mine ?? []) as { conversation_id: string }[]).map((m) => m.conversation_id);
  if (ids.length === 0) return done<CommSearchHit[]>([]);

  const pattern = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const { data } = await ctx.admin
    .from("comm_messages")
    .select("id, conversation_id, sender_id, body, created_at")
    .in("conversation_id", ids)
    .is("deleted_at", null)
    .neq("kind", "system")
    .ilike("body", pattern)
    .order("created_at", { ascending: false })
    .limit(30);

  const hits = ((data ?? []) as { id: string; conversation_id: string; sender_id: string | null; body: string; created_at: string }[]).map(
    (m): CommSearchHit => ({ messageId: m.id, conversationId: m.conversation_id, senderId: m.sender_id, body: m.body.slice(0, 200), createdAt: m.created_at }),
  );
  return done(hits);
}
