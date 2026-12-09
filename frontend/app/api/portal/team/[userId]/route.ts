import { NextRequest } from "next/server";
import { done, fail, isTeamAdmin, loadTeam, requirePortal } from "@/lib/team/server";
import { wouldCycle } from "@/lib/team/tree";

export const dynamic = "force-dynamic";

export async function PATCH(request: NextRequest, { params }: { params: { userId: string } }) {
  const auth = await requirePortal();
  if (!auth.ok) return auth.res;
  const { ctx } = auth;
  if (!isTeamAdmin(ctx)) return fail("Nur Admins dürfen die Organisation ändern.", 403);

  let raw: Record<string, unknown>;
  try {
    raw = (await request.json()) as Record<string, unknown>;
  } catch {
    return fail("Ungültiger JSON-Body.");
  }

  const { data: all } = await ctx.admin.from("comm_members").select("user_id, reports_to");
  const rows = (all ?? []) as { user_id: string; reports_to: string | null }[];
  if (!rows.some((r) => r.user_id === params.userId)) return fail("Person nicht gefunden.", 404);

  const update: Record<string, unknown> = {};
  if (raw.reportsTo !== undefined) {
    const target = raw.reportsTo === null || raw.reportsTo === "" ? null : raw.reportsTo;
    if (target !== null && (typeof target !== "string" || !rows.some((r) => r.user_id === target))) return fail("Vorgesetzte Person nicht gefunden.");
    const linked = rows.map((r) => ({ id: r.user_id, name: r.user_id, reportsTo: r.reports_to }));
    if (wouldCycle(linked, params.userId, target as string | null)) return fail("Das würde eine Schleife im Organigramm erzeugen.");
    update.reports_to = target;
  }
  if (raw.department !== undefined) {
    const v = typeof raw.department === "string" ? raw.department.trim() : "";
    if (v.length > 40) return fail("Die Abteilung darf höchstens 40 Zeichen lang sein.");
    update.department = v || null;
  }
  if (raw.position !== undefined) {
    const v = typeof raw.position === "string" ? raw.position.trim() : "";
    if (v.length > 60) return fail("Die Funktion darf höchstens 60 Zeichen lang sein.");
    update.position = v || null;
  }
  if (!Object.keys(update).length) return fail("Keine Änderung.");

  const { error } = await ctx.admin.from("comm_members").update(update).eq("user_id", params.userId);
  if (error) return fail("Speichern fehlgeschlagen.", 500);
  return done(await loadTeam(ctx));
}
