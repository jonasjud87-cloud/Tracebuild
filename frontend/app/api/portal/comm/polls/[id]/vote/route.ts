import { NextRequest } from "next/server";
import { done, fail, getParticipant, requirePortal } from "@/lib/comm/server";
import { pollClosed } from "@/lib/comm/util";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requirePortal();
  if (!auth.ok) return auth.res;
  const { ctx } = auth;

  const { data: pollRow } = await ctx.admin.from("comm_polls").select("id, conversation_id, multiple, closed, closes_at").eq("id", params.id).maybeSingle();
  const poll = pollRow as { id: string; conversation_id: string; multiple: boolean; closed: boolean; closes_at: string | null } | null;
  if (!poll || !(await getParticipant(ctx, poll.conversation_id))) return fail("Abstimmung nicht gefunden.", 404);
  if (pollClosed({ closed: poll.closed, closesAt: poll.closes_at })) return fail("Die Abstimmung ist beendet.");

  let raw: Record<string, unknown>;
  try {
    raw = (await request.json()) as Record<string, unknown>;
  } catch {
    return fail("Ungültiger JSON-Body.");
  }
  const requested = Array.isArray(raw.optionIds) ? Array.from(new Set(raw.optionIds.filter((v): v is string => typeof v === "string"))) : [];
  if (requested.length > 1 && !poll.multiple) return fail("Es ist nur eine Antwort erlaubt.");

  const { data: opts } = await ctx.admin.from("comm_poll_options").select("id").eq("poll_id", poll.id);
  const valid = new Set(((opts ?? []) as { id: string }[]).map((o) => o.id));
  if (requested.some((o) => !valid.has(o))) return fail("Ungültige Option.");

  await ctx.admin.from("comm_poll_votes").delete().eq("poll_id", poll.id).eq("user_id", ctx.id);
  if (requested.length > 0) {
    await ctx.admin.from("comm_poll_votes").insert(requested.map((option_id) => ({ poll_id: poll.id, option_id, conversation_id: poll.conversation_id, user_id: ctx.id })));
  }
  return done({ ok: true });
}
