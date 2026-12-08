import { NextRequest } from "next/server";
import { done, fail, loadConversations, requirePortal, syncTeam, systemMessage } from "@/lib/comm/server";
import { dmKey } from "@/lib/comm/util";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requirePortal();
  if (!auth.ok) return auth.res;
  return done(await loadConversations(auth.ctx));
}

export async function POST(request: NextRequest) {
  const auth = await requirePortal();
  if (!auth.ok) return auth.res;
  const { ctx } = auth;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return fail("Ungültiger JSON-Body.");
  }

  const team = await syncTeam(ctx);
  const teamIds = new Set(team.map((m) => m.id));

  if (body.kind === "dm") {
    const other = typeof body.userId === "string" ? body.userId : "";
    if (!other || other === ctx.id || !teamIds.has(other)) return fail("Ungültige Person.");
    const key = dmKey(ctx.id, other);
    const { data: existing } = await ctx.admin.from("comm_conversations").select("id").eq("dm_key", key).maybeSingle();
    let id = (existing as { id: string } | null)?.id;
    if (!id) {
      const { data: created, error } = await ctx.admin
        .from("comm_conversations")
        .insert({ kind: "dm", dm_key: key, created_by: ctx.id })
        .select("id")
        .single();
      if (error || !created) return fail("Chat konnte nicht erstellt werden.", 500);
      id = (created as { id: string }).id;
      await ctx.admin.from("comm_participants").insert([
        { conversation_id: id, user_id: ctx.id, role: "member" },
        { conversation_id: id, user_id: other, role: "member" },
      ]);
    } else {
      await ctx.admin.from("comm_participants").upsert({ conversation_id: id, user_id: ctx.id, role: "member" }, { onConflict: "conversation_id,user_id", ignoreDuplicates: true });
    }
    const [conv] = await loadConversations(ctx, id);
    return done(conv, 201);
  }

  if (body.kind === "group") {
    const title = typeof body.title === "string" ? body.title.trim() : "";
    if (title.length < 1 || title.length > 80) return fail("Der Gruppenname muss 1 bis 80 Zeichen lang sein.");
    const description = typeof body.description === "string" ? body.description.trim().slice(0, 300) : null;
    const memberIds = Array.isArray(body.memberIds) ? Array.from(new Set(body.memberIds.filter((v): v is string => typeof v === "string"))) : [];
    const others = memberIds.filter((m) => m !== ctx.id && teamIds.has(m));
    if (others.length < 1) return fail("Mindestens eine weitere Person auswählen.");
    if (others.length > 49) return fail("Maximal 50 Mitglieder.");

    const { data: created, error } = await ctx.admin
      .from("comm_conversations")
      .insert({ kind: "group", title, description: description || null, created_by: ctx.id })
      .select("id")
      .single();
    if (error || !created) return fail("Gruppe konnte nicht erstellt werden.", 500);
    const id = (created as { id: string }).id;
    await ctx.admin.from("comm_participants").insert([
      { conversation_id: id, user_id: ctx.id, role: "admin" },
      ...others.map((u) => ({ conversation_id: id, user_id: u, role: "member" })),
    ]);
    await systemMessage(ctx, id, `${ctx.name} hat die Gruppe erstellt.`);
    const [conv] = await loadConversations(ctx, id);
    return done(conv, 201);
  }

  return fail("Unbekannter Chat-Typ.");
}
