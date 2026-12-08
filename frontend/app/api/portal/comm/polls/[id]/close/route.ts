import { done, fail, getParticipant, requirePortal } from "@/lib/comm/server";

export const dynamic = "force-dynamic";

export async function POST(_req: Request, { params }: { params: { id: string } }) {
  const auth = await requirePortal();
  if (!auth.ok) return auth.res;
  const { ctx } = auth;

  const { data: pollRow } = await ctx.admin.from("comm_polls").select("id, conversation_id, created_by").eq("id", params.id).maybeSingle();
  const poll = pollRow as { id: string; conversation_id: string; created_by: string | null } | null;
  const me = poll ? await getParticipant(ctx, poll.conversation_id) : null;
  if (!poll || !me) return fail("Abstimmung nicht gefunden.", 404);
  if (poll.created_by !== ctx.id && me.role !== "admin") return fail("Nur die Ersteller:in oder Gruppen-Admins dürfen die Abstimmung beenden.", 403);

  await ctx.admin.from("comm_polls").update({ closed: true }).eq("id", poll.id);
  return done({ ok: true });
}
