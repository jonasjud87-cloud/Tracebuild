import { NextRequest } from "next/server";
import { MESSAGE_COLUMNS, done, fail, getParticipant, hydrateMessages, requirePortal, type PortalCtx } from "@/lib/comm/server";
import { validateBody } from "@/lib/comm/util";

export const dynamic = "force-dynamic";

type Row = Parameters<typeof hydrateMessages>[1][number];

async function loadOwn(ctx: PortalCtx, id: string) {
  const { data } = await ctx.admin.from("comm_messages").select(MESSAGE_COLUMNS).eq("id", id).maybeSingle();
  const row = data as Row | null;
  if (!row) return null;
  const me = await getParticipant(ctx, row.conversation_id);
  return me ? { row, me } : null;
}

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requirePortal();
  if (!auth.ok) return auth.res;
  const found = await loadOwn(auth.ctx, params.id);
  if (!found) return fail("Nachricht nicht gefunden.", 404);
  const [message] = await hydrateMessages(auth.ctx, [found.row]);
  return done(message);
}

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requirePortal();
  if (!auth.ok) return auth.res;
  const { ctx } = auth;
  const found = await loadOwn(ctx, params.id);
  if (!found) return fail("Nachricht nicht gefunden.", 404);
  if (found.row.sender_id !== ctx.id) return fail("Du kannst nur eigene Nachrichten bearbeiten.", 403);
  if (found.row.deleted_at || found.row.kind !== "text") return fail("Diese Nachricht kann nicht bearbeitet werden.");

  let raw: Record<string, unknown>;
  try {
    raw = (await request.json()) as Record<string, unknown>;
  } catch {
    return fail("Ungültiger JSON-Body.");
  }
  const body = validateBody(raw.body, true);
  if (!body.ok) return fail(body.error);

  const { data, error } = await ctx.admin
    .from("comm_messages")
    .update({ body: body.value, edited_at: new Date().toISOString() })
    .eq("id", params.id)
    .select(MESSAGE_COLUMNS)
    .single();
  if (error || !data) return fail("Nachricht konnte nicht geändert werden.", 500);
  const [message] = await hydrateMessages(ctx, [data as Row]);
  return done(message);
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requirePortal();
  if (!auth.ok) return auth.res;
  const { ctx } = auth;
  const found = await loadOwn(ctx, params.id);
  if (!found) return fail("Nachricht nicht gefunden.", 404);
  const isAdmin = found.me.role === "admin";
  if (found.row.sender_id !== ctx.id && !isAdmin) return fail("Keine Berechtigung.", 403);
  if (found.row.kind === "system") return fail("Systemnachrichten können nicht gelöscht werden.");

  const { data: atts } = await ctx.admin.from("comm_attachments").select("path").eq("message_id", params.id);
  const paths = ((atts ?? []) as { path: string }[]).map((a) => a.path);
  if (paths.length > 0) await ctx.admin.storage.from("comm-files").remove(paths);
  await ctx.admin.from("comm_attachments").delete().eq("message_id", params.id);
  await ctx.admin.from("comm_reactions").delete().eq("message_id", params.id);

  const { data, error } = await ctx.admin
    .from("comm_messages")
    .update({ deleted_at: new Date().toISOString(), body: "" })
    .eq("id", params.id)
    .select(MESSAGE_COLUMNS)
    .single();
  if (error || !data) return fail("Nachricht konnte nicht gelöscht werden.", 500);
  const [message] = await hydrateMessages(ctx, [data as Row]);
  return done(message);
}
