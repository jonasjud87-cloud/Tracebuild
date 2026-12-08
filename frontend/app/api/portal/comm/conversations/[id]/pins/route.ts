import { NextRequest } from "next/server";
import { MESSAGE_COLUMNS, done, fail, getParticipant, hydrateMessages, requirePortal } from "@/lib/comm/server";

export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requirePortal();
  if (!auth.ok) return auth.res;
  const { ctx } = auth;
  if (!(await getParticipant(ctx, params.id))) return fail("Chat nicht gefunden.", 404);
  const { data } = await ctx.admin
    .from("comm_messages")
    .select(MESSAGE_COLUMNS)
    .eq("conversation_id", params.id)
    .not("pinned_at", "is", null)
    .is("deleted_at", null)
    .order("pinned_at", { ascending: true })
    .limit(20);
  return done(await hydrateMessages(ctx, (data ?? []) as Parameters<typeof hydrateMessages>[1]));
}
