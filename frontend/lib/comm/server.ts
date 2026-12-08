import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ADMIN_EMAILS } from "@/lib/auth";
import { canUsePortal, portalDisplayName, portalInitials } from "@/lib/portal-access";
import { bodyLabel, memberColor, pollClosed } from "./util";
import type { CommAvailability, CommConversation, CommMember, CommMessage, CommPoll, CommReaction } from "./types";

export type PortalCtx = { id: string; email: string; name: string; admin: SupabaseClient };

export function fail(message: string, status = 400) {
  return NextResponse.json({ data: null, error: message }, { status });
}

export function done<T>(data: T, status = 200) {
  return NextResponse.json({ data, error: null }, { status });
}

export async function requirePortal(): Promise<{ ok: true; ctx: PortalCtx } | { ok: false; res: NextResponse }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, res: fail("Nicht eingeloggt", 401) };
  if (user.banned_until && Date.parse(user.banned_until) > Date.now()) return { ok: false, res: fail("Zugriff verweigert", 403) };
  if (!canUsePortal(user, ADMIN_EMAILS)) return { ok: false, res: fail("Zugriff verweigert", 403) };
  const email = user.email ?? "";
  const name = portalDisplayName(user) || email.split("@")[0] || "Team";
  return { ok: true, ctx: { id: user.id, email, name, admin: createAdminClient() } };
}

type MemberRow = { user_id: string; email: string; name: string; color: string; position?: string | null; bio?: string | null; availability?: CommAvailability | null; last_seen_at?: string | null };

export function isAdminEmail(email: string): boolean {
  return ADMIN_EMAILS.has(email.toLowerCase());
}

export function toMember(row: MemberRow): CommMember {
  const name = row.name || row.email.split("@")[0] || "Team";
  const isAdmin = isAdminEmail(row.email);
  return {
    id: row.user_id,
    name,
    email: row.email,
    color: row.color,
    initials: portalInitials(name, row.email),
    position: row.position?.trim() || (isAdmin ? "Admin" : "Teammitglied"),
    bio: row.bio ?? "",
    availability: row.availability ?? "available",
    isAdmin,
    lastSeenAt: row.last_seen_at ?? null,
  };
}

export const GENERAL_KEY = "general";

async function ensureGeneral(ctx: PortalCtx, rows: MemberRow[]) {
  try {
    let { data: conv } = await ctx.admin.from("comm_conversations").select("id").eq("dm_key", GENERAL_KEY).maybeSingle();
    let created = false;
    if (!conv) {
      const ins = await ctx.admin
        .from("comm_conversations")
        .insert({ kind: "group", title: "Allgemein", description: "Ankündigungen und Austausch für das ganze Unternehmen", dm_key: GENERAL_KEY, created_by: null })
        .select("id")
        .maybeSingle();
      conv = ins.data ?? (await ctx.admin.from("comm_conversations").select("id").eq("dm_key", GENERAL_KEY).maybeSingle()).data;
      created = !!ins.data;
    }
    const id = (conv as { id: string } | null)?.id;
    if (!id) return;
    const { data: have } = await ctx.admin.from("comm_participants").select("user_id").eq("conversation_id", id);
    const haveIds = new Set(((have ?? []) as { user_id: string }[]).map((p) => p.user_id));
    const missing = rows.filter((r) => !haveIds.has(r.user_id));
    if (missing.length === 0) return;
    await ctx.admin.from("comm_participants").upsert(
      missing.map((r) => ({ conversation_id: id, user_id: r.user_id, role: isAdminEmail(r.email) ? "admin" : "member" })),
      { onConflict: "conversation_id,user_id", ignoreDuplicates: true },
    );
    if (created) await systemMessage(ctx, id, "Willkommen in «Allgemein». Hier ist das ganze Team.");
    else if (missing.length > 0 && haveIds.size > 0) await systemMessage(ctx, id, `${missing.map((r) => r.name || r.email.split("@")[0]).join(", ")} ${missing.length > 1 ? "sind" : "ist"} dem Team beigetreten.`);
  } catch {}
}

export async function syncTeam(ctx: PortalCtx): Promise<CommMember[]> {
  const { data } = await ctx.admin.auth.admin.listUsers({ page: 1, perPage: 200 });
  const eligible = (data?.users ?? []).filter((u) => canUsePortal(u, ADMIN_EMAILS) && !(u.banned_until && Date.parse(u.banned_until) > Date.now()));
  if (!eligible.some((u) => u.id === ctx.id)) {
    eligible.push({ id: ctx.id, email: ctx.email, user_metadata: {} } as (typeof eligible)[number]);
  }
  const rows: MemberRow[] = eligible.map((u) => ({
    user_id: u.id,
    email: u.email ?? "",
    name: u.id === ctx.id ? ctx.name : portalDisplayName(u) || (u.email ?? "").split("@")[0],
    color: memberColor(u.id),
  }));
  await ctx.admin.from("comm_members").upsert(rows, { onConflict: "user_id" });
  await ensureGeneral(ctx, rows);
  const { data: all } = await ctx.admin.from("comm_members").select("user_id, email, name, color, position, bio, availability, last_seen_at").in("user_id", rows.map((r) => r.user_id));
  return ((all ?? []) as MemberRow[]).map(toMember).sort((a, b) => a.name.localeCompare(b.name, "de"));
}

export async function getParticipant(ctx: PortalCtx, conversationId: string) {
  const { data } = await ctx.admin
    .from("comm_participants")
    .select("conversation_id, user_id, role, muted, pinned, last_read_at")
    .eq("conversation_id", conversationId)
    .eq("user_id", ctx.id)
    .maybeSingle();
  return data as { conversation_id: string; user_id: string; role: "admin" | "member"; muted: boolean; pinned: boolean; last_read_at: string } | null;
}

type ConvRow = {
  id: string;
  kind: "dm" | "group";
  title: string | null;
  description: string | null;
  created_by: string | null;
  last_message_at: string;
  last_message_preview: string | null;
};

export async function loadConversations(ctx: PortalCtx, onlyId?: string): Promise<CommConversation[]> {
  let mine = ctx.admin.from("comm_participants").select("conversation_id, role, muted, pinned").eq("user_id", ctx.id);
  if (onlyId) mine = mine.eq("conversation_id", onlyId);
  const { data: myRows } = await mine;
  const mineList = (myRows ?? []) as { conversation_id: string; role: "admin" | "member"; muted: boolean; pinned: boolean }[];
  const ids = mineList.map((m) => m.conversation_id);
  if (ids.length === 0) return [];

  const [{ data: convs }, { data: parts }, { data: unread }] = await Promise.all([
    ctx.admin.from("comm_conversations").select("id, kind, title, description, created_by, last_message_at, last_message_preview").in("id", ids),
    ctx.admin.from("comm_participants").select("conversation_id, user_id, role").in("conversation_id", ids),
    ctx.admin.rpc("comm_unread_counts", { p_user: ctx.id }),
  ]);

  const unreadMap = new Map<string, number>();
  for (const u of (unread ?? []) as { conversation_id: string; unread: number | string }[]) unreadMap.set(u.conversation_id, Number(u.unread));
  const partMap = new Map<string, { id: string; role: "admin" | "member" }[]>();
  for (const p of (parts ?? []) as { conversation_id: string; user_id: string; role: "admin" | "member" }[]) {
    const list = partMap.get(p.conversation_id) ?? [];
    list.push({ id: p.user_id, role: p.role });
    partMap.set(p.conversation_id, list);
  }
  const mineMap = new Map(mineList.map((m) => [m.conversation_id, m]));

  return ((convs ?? []) as ConvRow[])
    .map((c): CommConversation => {
      const m = mineMap.get(c.id)!;
      return {
        id: c.id,
        kind: c.kind,
        title: c.title,
        description: c.description,
        createdBy: c.created_by,
        lastMessageAt: c.last_message_at,
        lastMessagePreview: c.last_message_preview,
        unread: unreadMap.get(c.id) ?? 0,
        muted: m.muted,
        pinned: m.pinned,
        myRole: m.role,
        participants: partMap.get(c.id) ?? [],
      };
    })
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || Date.parse(b.lastMessageAt) - Date.parse(a.lastMessageAt));
}

type MsgRow = {
  id: string;
  conversation_id: string;
  sender_id: string | null;
  kind: "text" | "poll" | "system";
  body: string;
  reply_to: string | null;
  edited_at: string | null;
  deleted_at: string | null;
  created_at: string;
  pinned_at: string | null;
};

export const MESSAGE_COLUMNS = "id, conversation_id, sender_id, kind, body, reply_to, edited_at, deleted_at, created_at, pinned_at";

export async function hydrateMessages(ctx: PortalCtx, rows: MsgRow[]): Promise<CommMessage[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const replyIds = Array.from(new Set(rows.map((r) => r.reply_to).filter((v): v is string => !!v)));
  const pollMsgIds = rows.filter((r) => r.kind === "poll").map((r) => r.id);

  const [{ data: atts }, { data: reacts }, { data: replies }, { data: polls }, { data: stars }] = await Promise.all([
    ctx.admin.from("comm_attachments").select("id, message_id, name, mime, size").in("message_id", ids),
    ctx.admin.from("comm_reactions").select("message_id, user_id, emoji, created_at").in("message_id", ids).order("created_at"),
    replyIds.length ? ctx.admin.from("comm_messages").select("id, sender_id, body, deleted_at").in("id", replyIds) : Promise.resolve({ data: [] }),
    pollMsgIds.length ? ctx.admin.from("comm_polls").select("id, message_id, question, multiple, anonymous, closed, closes_at").in("message_id", pollMsgIds) : Promise.resolve({ data: [] }),
    ctx.admin.from("comm_stars").select("message_id").eq("user_id", ctx.id).in("message_id", ids),
  ]);
  const starred = new Set(((stars ?? []) as { message_id: string }[]).map((x) => x.message_id));

  const pollRows = (polls ?? []) as { id: string; message_id: string; question: string; multiple: boolean; anonymous: boolean; closed: boolean; closes_at: string | null }[];
  const pollIds = pollRows.map((p) => p.id);
  const [{ data: opts }, { data: votes }] = pollIds.length
    ? await Promise.all([
        ctx.admin.from("comm_poll_options").select("id, poll_id, label, position").in("poll_id", pollIds).order("position"),
        ctx.admin.from("comm_poll_votes").select("poll_id, option_id, user_id").in("poll_id", pollIds),
      ])
    : [{ data: [] }, { data: [] }];

  const pollByMsg = new Map<string, CommPoll>();
  for (const p of pollRows) {
    const pOpts = ((opts ?? []) as { id: string; poll_id: string; label: string }[]).filter((o) => o.poll_id === p.id);
    const pVotes = ((votes ?? []) as { poll_id: string; option_id: string; user_id: string }[]).filter((v) => v.poll_id === p.id);
    pollByMsg.set(p.message_id, {
      id: p.id,
      question: p.question,
      multiple: p.multiple,
      anonymous: p.anonymous,
      closed: pollClosed({ closed: p.closed, closesAt: p.closes_at }),
      closesAt: p.closes_at,
      totalVoters: new Set(pVotes.map((v) => v.user_id)).size,
      options: pOpts.map((o) => {
        const ov = pVotes.filter((v) => v.option_id === o.id);
        return {
          id: o.id,
          label: o.label,
          votes: ov.length,
          voters: p.anonymous ? [] : ov.map((v) => v.user_id),
          mine: ov.some((v) => v.user_id === ctx.id),
        };
      }),
    });
  }

  const replyMap = new Map(((replies ?? []) as { id: string; sender_id: string | null; body: string; deleted_at: string | null }[]).map((r) => [r.id, r]));

  return rows.map((r): CommMessage => {
    const reply = r.reply_to ? replyMap.get(r.reply_to) : undefined;
    const rx = new Map<string, string[]>();
    for (const x of (reacts ?? []) as { message_id: string; user_id: string; emoji: string }[]) {
      if (x.message_id !== r.id) continue;
      rx.set(x.emoji, [...(rx.get(x.emoji) ?? []), x.user_id]);
    }
    const reactions: CommReaction[] = Array.from(rx, ([emoji, userIds]) => ({ emoji, userIds }));
    const gone = r.deleted_at !== null;
    return {
      id: r.id,
      conversationId: r.conversation_id,
      senderId: r.sender_id,
      kind: r.kind,
      body: gone ? "" : r.body,
      replyTo: reply ? { id: reply.id, senderId: reply.sender_id, body: reply.deleted_at ? "" : bodyLabel(reply.body).slice(0, 140), deleted: reply.deleted_at !== null } : null,
      editedAt: r.edited_at,
      deletedAt: r.deleted_at,
      createdAt: r.created_at,
      pinnedAt: gone ? null : r.pinned_at,
      starred: starred.has(r.id),
      attachments: gone ? [] : ((atts ?? []) as { id: string; message_id: string; name: string; mime: string; size: number }[]).filter((a) => a.message_id === r.id).map((a) => ({ id: a.id, name: a.name, mime: a.mime, size: Number(a.size) })),
      reactions: gone ? [] : reactions,
      poll: gone ? null : pollByMsg.get(r.id) ?? null,
    };
  });
}

export async function systemMessage(ctx: PortalCtx, conversationId: string, body: string) {
  await ctx.admin.from("comm_messages").insert({ conversation_id: conversationId, sender_id: null, kind: "system", body });
  await ctx.admin.from("comm_conversations").update({ last_message_at: new Date().toISOString(), last_message_preview: body.slice(0, 120) }).eq("id", conversationId);
}
