import { NextRequest } from "next/server";
import { done, fail, getParticipant, requirePortal } from "@/lib/comm/server";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requirePortal();
  if (!auth.ok) return auth.res;
  const { ctx } = auth;
  const { data: msg } = await ctx.admin.from("comm_messages").select("id, conversation_id, kind, deleted_at").eq("id", params.id).maybeSingle();
  const row = msg as { id: string; conversation_id: string; kind: string; deleted_at: string | null } | null;
  if (!row || !(await getParticipant(ctx, row.conversation_id))) return fail("Nachricht nicht gefunden.", 404);
  if (row.deleted_at || row.kind === "system") return fail("Diese Nachricht kann nicht angeheftet werden.");
  let raw: Record<string, unknown> = {};
  try {
    raw = (await request.json()) as Record<string, unknown>;
  } catch {}
  const value = raw.value !== false;
  if (value) {
    const { count } = await ctx.admin.from("comm_messages").select("id", { count: "exact", head: true }).eq("conversation_id", row.conversation_id).not("pinned_at", "is", null);
    if ((count ?? 0) >= 20) return fail("Es können höchstens 20 Nachrichten angeheftet werden.");
  }
  await ctx.admin.from("comm_messages").update(value ? { pinned_at: new Date().toISOString(), pinned_by: ctx.id } : { pinned_at: null, pinned_by: null }).eq("id", params.id);
  return done({ pinned: value });
}
