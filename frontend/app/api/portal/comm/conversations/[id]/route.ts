import { NextRequest } from "next/server";
import { done, fail, getParticipant, loadConversations, requirePortal, syncTeam, systemMessage } from "@/lib/comm/server";

export const dynamic = "force-dynamic";

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requirePortal();
  if (!auth.ok) return auth.res;
  const { ctx } = auth;
  const me = await getParticipant(ctx, params.id);
  if (!me) return fail("Chat nicht gefunden.", 404);

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return fail("Ungültiger JSON-Body.");
  }

  const { data: convRow } = await ctx.admin.from("comm_conversations").select("kind, dm_key").eq("id", params.id).single();
  const kind = (convRow as { kind: "dm" | "group"; dm_key: string | null } | null)?.kind;
  const isGeneral = (convRow as { dm_key: string | null } | null)?.dm_key === "general";
  const isGroup = kind === "group";
  const isAdmin = me.role === "admin";
  const action = body.action;

  if (action === "read") {
    await ctx.admin.from("comm_participants").update({ last_read_at: new Date().toISOString() }).eq("conversation_id", params.id).eq("user_id", ctx.id);
    return done({ ok: true });
  }
  if (action === "mute" || action === "pin") {
    const value = body.value === true;
    await ctx.admin.from("comm_participants").update(action === "mute" ? { muted: value } : { pinned: value }).eq("conversation_id", params.id).eq("user_id", ctx.id);
    return done({ ok: true });
  }

  if (!isGroup) return fail("Diese Aktion ist nur in Gruppen möglich.");

  if (isGeneral && (action === "leave" || action === "remove")) return fail("Aus «Allgemein» kann niemand austreten oder entfernt werden.");

  if (action === "leave") {
    await ctx.admin.from("comm_participants").delete().eq("conversation_id", params.id).eq("user_id", ctx.id);
    const { data: rest } = await ctx.admin.from("comm_participants").select("user_id, role").eq("conversation_id", params.id);
    const list = (rest ?? []) as { user_id: string; role: string }[];
    if (list.length === 0) {
      await ctx.admin.from("comm_conversations").delete().eq("id", params.id);
    } else {
      if (!list.some((p) => p.role === "admin")) {
        await ctx.admin.from("comm_participants").update({ role: "admin" }).eq("conversation_id", params.id).eq("user_id", list[0].user_id);
      }
      await systemMessage(ctx, params.id, `${ctx.name} hat die Gruppe verlassen.`);
    }
    return done({ ok: true });
  }

  if (!isAdmin) return fail("Nur Gruppen-Admins dürfen das.", 403);

  if (action === "rename") {
    const title = typeof body.title === "string" ? body.title.trim() : "";
    if (title.length < 1 || title.length > 80) return fail("Der Gruppenname muss 1 bis 80 Zeichen lang sein.");
    const description = typeof body.description === "string" ? body.description.trim().slice(0, 300) : undefined;
    await ctx.admin.from("comm_conversations").update({ title, ...(description !== undefined ? { description: description || null } : {}) }).eq("id", params.id);
    await systemMessage(ctx, params.id, `${ctx.name} hat die Gruppe in «${title}» umbenannt.`);
  } else if (action === "add") {
    const team = await syncTeam(ctx);
    const teamMap = new Map(team.map((m) => [m.id, m]));
    const ids = Array.isArray(body.userIds) ? Array.from(new Set(body.userIds.filter((v): v is string => typeof v === "string" && teamMap.has(v)))) : [];
    if (ids.length === 0) return fail("Keine gültigen Personen ausgewählt.");
    const { data: existing } = await ctx.admin.from("comm_participants").select("user_id").eq("conversation_id", params.id);
    const have = new Set(((existing ?? []) as { user_id: string }[]).map((p) => p.user_id));
    const fresh = ids.filter((u) => !have.has(u));
    if (fresh.length === 0) return fail("Alle sind bereits in der Gruppe.");
    if (have.size + fresh.length > 50) return fail("Maximal 50 Mitglieder.");
    await ctx.admin.from("comm_participants").insert(fresh.map((u) => ({ conversation_id: params.id, user_id: u, role: "member" })));
    await systemMessage(ctx, params.id, `${ctx.name} hat ${fresh.map((u) => teamMap.get(u)!.name).join(", ")} hinzugefügt.`);
  } else if (action === "remove") {
    const userId = typeof body.userId === "string" ? body.userId : "";
    if (!userId || userId === ctx.id) return fail("Ungültige Person.");
    const { data: target } = await ctx.admin.from("comm_participants").select("user_id").eq("conversation_id", params.id).eq("user_id", userId).maybeSingle();
    if (!target) return fail("Person ist nicht in der Gruppe.", 404);
    const { data: m } = await ctx.admin.from("comm_members").select("name").eq("user_id", userId).maybeSingle();
    await ctx.admin.from("comm_participants").delete().eq("conversation_id", params.id).eq("user_id", userId);
    await systemMessage(ctx, params.id, `${ctx.name} hat ${(m as { name: string } | null)?.name || "eine Person"} entfernt.`);
  } else if (action === "role") {
    const userId = typeof body.userId === "string" ? body.userId : "";
    const role = body.role === "admin" ? "admin" : "member";
    if (!userId || userId === ctx.id) return fail("Ungültige Person.");
    await ctx.admin.from("comm_participants").update({ role }).eq("conversation_id", params.id).eq("user_id", userId);
  } else {
    return fail("Unbekannte Aktion.");
  }

  const [conv] = await loadConversations(ctx, params.id);
  return done(conv);
}
