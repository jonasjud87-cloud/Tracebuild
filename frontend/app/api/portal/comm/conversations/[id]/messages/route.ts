import { NextRequest } from "next/server";
import { MESSAGE_COLUMNS, done, fail, getParticipant, hydrateMessages, requirePortal } from "@/lib/comm/server";
import { previewOf, validateBody, validatePoll } from "@/lib/comm/util";
import type { CommAttachmentInput } from "@/lib/comm/types";

export const dynamic = "force-dynamic";

const PAGE = 40;

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requirePortal();
  if (!auth.ok) return auth.res;
  const { ctx } = auth;
  if (!(await getParticipant(ctx, params.id))) return fail("Chat nicht gefunden.", 404);

  const before = request.nextUrl.searchParams.get("before");
  let q = ctx.admin.from("comm_messages").select(MESSAGE_COLUMNS).eq("conversation_id", params.id).order("created_at", { ascending: false }).limit(PAGE + 1);
  if (before && !Number.isNaN(Date.parse(before))) q = q.lt("created_at", before);
  const { data, error } = await q;
  if (error) return fail("Nachrichten konnten nicht geladen werden.", 500);
  const rows = (data ?? []) as Parameters<typeof hydrateMessages>[1];
  const hasMore = rows.length > PAGE;
  const page = rows.slice(0, PAGE).reverse();
  return done({ messages: await hydrateMessages(ctx, page), hasMore });
}

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requirePortal();
  if (!auth.ok) return auth.res;
  const { ctx } = auth;
  if (!(await getParticipant(ctx, params.id))) return fail("Chat nicht gefunden.", 404);

  let raw: Record<string, unknown>;
  try {
    raw = (await request.json()) as Record<string, unknown>;
  } catch {
    return fail("Ungültiger JSON-Body.");
  }

  const attachments: CommAttachmentInput[] = Array.isArray(raw.attachments)
    ? raw.attachments.filter((a): a is CommAttachmentInput => !!a && typeof a === "object" && typeof (a as CommAttachmentInput).path === "string" && typeof (a as CommAttachmentInput).name === "string")
    : [];
  if (attachments.length > 10) return fail("Maximal 10 Dateien pro Nachricht.");
  const prefix = `${params.id}/${ctx.id}/`;
  if (attachments.some((a) => !a.path.startsWith(prefix) || a.path.includes(".."))) return fail("Ungültiger Dateipfad.");

  const poll = raw.poll !== undefined ? validatePoll(raw.poll) : null;
  if (poll && !poll.ok) return fail(poll.error);

  const body = validateBody(raw.body, !poll && attachments.length === 0);
  if (!body.ok) return fail(body.error);

  let replyTo: string | null = null;
  if (typeof raw.replyTo === "string" && raw.replyTo) {
    const { data: target } = await ctx.admin.from("comm_messages").select("id").eq("id", raw.replyTo).eq("conversation_id", params.id).maybeSingle();
    if (!target) return fail("Die Nachricht, auf die geantwortet wird, existiert nicht.");
    replyTo = raw.replyTo;
  }

  const pollValue = poll && poll.ok ? poll.value : null;
  const text = pollValue ? pollValue.question : body.value;
  const { data: msg, error } = await ctx.admin
    .from("comm_messages")
    .insert({ conversation_id: params.id, sender_id: ctx.id, kind: pollValue ? "poll" : "text", body: text, reply_to: replyTo })
    .select(MESSAGE_COLUMNS)
    .single();
  if (error || !msg) return fail("Nachricht konnte nicht gesendet werden.", 500);
  const row = msg as Parameters<typeof hydrateMessages>[1][number];

  if (attachments.length > 0) {
    await ctx.admin.from("comm_attachments").insert(
      attachments.map((a) => ({ message_id: row.id, conversation_id: params.id, path: a.path, name: a.name.slice(0, 200), mime: (a.mime || "application/octet-stream").slice(0, 120), size: Math.max(0, Math.floor(a.size || 0)) })),
    );
  }
  if (pollValue) {
    const { data: p } = await ctx.admin
      .from("comm_polls")
      .insert({ message_id: row.id, conversation_id: params.id, question: pollValue.question, multiple: pollValue.multiple, anonymous: pollValue.anonymous, closes_at: pollValue.closesAt ?? null, created_by: ctx.id })
      .select("id")
      .single();
    const pollId = (p as { id: string } | null)?.id;
    if (pollId) {
      await ctx.admin.from("comm_poll_options").insert(pollValue.options.map((label, i) => ({ poll_id: pollId, conversation_id: params.id, label, position: i })));
    }
  }

  await ctx.admin
    .from("comm_conversations")
    .update({ last_message_at: row.created_at, last_message_preview: previewOf(text, { poll: !!pollValue, files: attachments.length }) })
    .eq("id", params.id);
  await ctx.admin.from("comm_participants").update({ last_read_at: row.created_at }).eq("conversation_id", params.id).eq("user_id", ctx.id);

  const [message] = await hydrateMessages(ctx, [row]);
  return done(message, 201);
}
