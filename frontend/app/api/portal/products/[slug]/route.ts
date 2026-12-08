import { NextRequest } from "next/server";
import { canEditProducts, done, fail, loadDetail, requirePortal } from "@/lib/products/server";
import { validateProduct } from "@/lib/products/validate";

export const dynamic = "force-dynamic";

type Ctx = { params: { slug: string } };

export async function GET(_req: NextRequest, { params }: Ctx) {
  const auth = await requirePortal();
  if (!auth.ok) return auth.res;
  const detail = await loadDetail(auth.ctx, params.slug);
  if (!detail) return fail("Produkt nicht gefunden.", 404);
  return done(detail);
}

export async function PATCH(request: NextRequest, { params }: Ctx) {
  const auth = await requirePortal();
  if (!auth.ok) return auth.res;
  const { ctx } = auth;
  if (!canEditProducts(ctx)) return fail("Nur Admins dürfen Produkte bearbeiten.", 403);
  let raw: Record<string, unknown>;
  try {
    raw = (await request.json()) as Record<string, unknown>;
  } catch {
    return fail("Ungültiger JSON-Body.");
  }
  const v = validateProduct(raw, true);
  if (!v.ok) return fail(v.error);
  if (!Object.keys(v.value).length) return fail("Keine Änderung.");
  const { error } = await ctx.admin.from("hub_products").update({ ...v.value, updated_at: new Date().toISOString() }).eq("slug", params.slug);
  if (error) return fail("Speichern fehlgeschlagen.", 500);
  const detail = await loadDetail(ctx, params.slug);
  return detail ? done(detail) : fail("Produkt nicht gefunden.", 404);
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const auth = await requirePortal();
  if (!auth.ok) return auth.res;
  const { ctx } = auth;
  if (!canEditProducts(ctx)) return fail("Nur Admins dürfen Produkte löschen.", 403);
  const { error } = await ctx.admin.from("hub_products").delete().eq("slug", params.slug);
  if (error) return fail("Löschen fehlgeschlagen.", 500);
  return done({ ok: true });
}
