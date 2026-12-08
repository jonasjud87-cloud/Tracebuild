import { NextRequest } from "next/server";
import { done, fail, isAdminEmail, requirePortal, syncTeam } from "@/lib/comm/server";

export const dynamic = "force-dynamic";

const AVAILABILITY = ["available", "busy", "away"];

export async function PATCH(request: NextRequest) {
  const auth = await requirePortal();
  if (!auth.ok) return auth.res;
  const { ctx } = auth;

  let raw: Record<string, unknown>;
  try {
    raw = (await request.json()) as Record<string, unknown>;
  } catch {
    return fail("Ungültiger JSON-Body.");
  }

  const callerIsAdmin = isAdminEmail(ctx.email);
  const targetId = typeof raw.userId === "string" && raw.userId ? raw.userId : ctx.id;
  if (targetId !== ctx.id && !callerIsAdmin) return fail("Nur Admins dürfen fremde Profile ändern.", 403);

  const update: Record<string, unknown> = {};
  if (raw.position !== undefined) {
    if (!callerIsAdmin) return fail("Die Funktion kann nur ein Admin ändern.", 403);
    const v = typeof raw.position === "string" ? raw.position.trim() : "";
    if (v.length > 60) return fail("Die Funktion darf höchstens 60 Zeichen lang sein.");
    update.position = v || null;
  }
  if (raw.bio !== undefined) {
    const v = typeof raw.bio === "string" ? raw.bio.trim() : "";
    if (v.length > 300) return fail("Die Beschreibung darf höchstens 300 Zeichen lang sein.");
    update.bio = v || null;
  }
  if (raw.availability !== undefined) {
    if (targetId !== ctx.id) return fail("Den Status kann nur die Person selbst ändern.", 403);
    if (typeof raw.availability !== "string" || !AVAILABILITY.includes(raw.availability)) return fail("Ungültiger Status.");
    update.availability = raw.availability;
  }
  if (Object.keys(update).length === 0) return fail("Nichts zu ändern.");

  const { error } = await ctx.admin.from("comm_members").update(update).eq("user_id", targetId);
  if (error) return fail("Profil konnte nicht gespeichert werden.", 500);
  const team = await syncTeam(ctx);
  const member = team.find((m) => m.id === targetId);
  return done(member ?? null);
}
