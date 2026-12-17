import { NextRequest } from "next/server";
import { authorizeIdeaAction } from "@/lib/ideas/raters";
import { done, errorResponse, fail, loadSettingsView, requirePortal } from "@/lib/ideas/server";
import { toSettingsRow, validateSettings } from "@/lib/ideas/settings";
import { readSettings } from "@/lib/ideas/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requirePortal();
  if (!auth.ok) return auth.res;
  try {
    return done(await loadSettingsView(auth.ctx));
  } catch (e) {
    return errorResponse(e);
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requirePortal();
  if (!auth.ok) return auth.res;
  const { ctx } = auth;
  if (!authorizeIdeaAction(ctx.email, "admin")) return fail("Nur Admins dürfen Einstellungen ändern.", 403);
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return fail("Ungültiger JSON-Body.");
  }
  try {
    const current = await readSettings(ctx.admin);
    const v = validateSettings(raw, current);
    if (!v.ok) return fail(v.error);
    const { error } = await ctx.admin
      .from("hub_idea_settings")
      .upsert({ id: true, ...toSettingsRow(v.value), updated_at: new Date().toISOString(), updated_by: ctx.id }, { onConflict: "id" });
    if (error) throw new Error(error.message);
    return done(await loadSettingsView(ctx));
  } catch (e) {
    return errorResponse(e);
  }
}
