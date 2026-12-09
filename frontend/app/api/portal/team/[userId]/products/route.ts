import { NextRequest } from "next/server";
import { done, fail, isTeamAdmin, loadTeam, requirePortal } from "@/lib/team/server";

export const dynamic = "force-dynamic";

const idOrNull = (v: unknown): string | null | undefined => (v === null ? null : typeof v === "string" && v ? v : undefined);

export async function POST(request: NextRequest, { params }: { params: { userId: string } }) {
  const auth = await requirePortal();
  if (!auth.ok) return auth.res;
  const { ctx } = auth;
  if (!isTeamAdmin(ctx)) return fail("Nur Admins dürfen Zuordnungen ändern.", 403);

  let raw: Record<string, unknown>;
  try {
    raw = (await request.json()) as Record<string, unknown>;
  } catch {
    return fail("Ungültiger JSON-Body.");
  }
  const from = idOrNull(raw.from);
  const to = idOrNull(raw.to);
  if (from === undefined || to === undefined) return fail("Produkt fehlt.");
  if (from === to) return done(await loadTeam(ctx));

  const { data: member } = await ctx.admin.from("comm_members").select("user_id").eq("user_id", params.userId).maybeSingle();
  if (!member) return fail("Person nicht gefunden.", 404);

  let role = "Mitarbeit";
  if (from) {
    const { data: old } = await ctx.admin.from("hub_product_members").select("role").eq("product_id", from).eq("user_id", params.userId).maybeSingle();
    if (old) role = (old as { role: string }).role;
  }
  if (to) {
    const { data: target } = await ctx.admin.from("hub_products").select("id").eq("id", to).maybeSingle();
    if (!target) return fail("Produkt nicht gefunden.", 404);
    const { error } = await ctx.admin.from("hub_product_members").upsert({ product_id: to, user_id: params.userId, role }, { onConflict: "product_id,user_id", ignoreDuplicates: true });
    if (error) return fail("Zuordnung fehlgeschlagen.", 500);
  }
  if (from) {
    const { error } = await ctx.admin.from("hub_product_members").delete().eq("product_id", from).eq("user_id", params.userId);
    if (error) return fail("Zuordnung fehlgeschlagen.", 500);
  }
  return done(await loadTeam(ctx));
}
