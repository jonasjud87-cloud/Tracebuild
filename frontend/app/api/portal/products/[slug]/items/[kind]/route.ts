import { NextRequest } from "next/server";
import { canEditProducts, done, fail, loadDetail, requirePortal } from "@/lib/products/server";
import { ITEM_TABLES, isItemKind, validateItem } from "@/lib/products/validate";

export const dynamic = "force-dynamic";

type Ctx = { params: { slug: string; kind: string } };

async function parse(request: NextRequest) {
  try {
    return (await request.json()) as Record<string, unknown>;
  } catch {
    return null;
  }
}

async function productId(admin: import("@supabase/supabase-js").SupabaseClient, slug: string) {
  const { data } = await admin.from("hub_products").select("id").eq("slug", slug).maybeSingle();
  return (data as { id: string } | null)?.id ?? null;
}

export async function POST(request: NextRequest, { params }: Ctx) {
  const auth = await requirePortal();
  if (!auth.ok) return auth.res;
  const { ctx } = auth;
  if (!canEditProducts(ctx)) return fail("Nur Admins dürfen Einträge ändern.", 403);
  if (!isItemKind(params.kind)) return fail("Unbekannter Bereich.", 404);
  const raw = await parse(request);
  if (!raw) return fail("Ungültiger JSON-Body.");
  const pid = await productId(ctx.admin, params.slug);
  if (!pid) return fail("Produkt nicht gefunden.", 404);
  const v = validateItem(params.kind, raw, false);
  if (!v.ok) return fail(v.error);
  const table = ITEM_TABLES[params.kind];
  const extra: Record<string, unknown> = {};
  if (params.kind === "milestones" || params.kind === "links") {
    const { data: last } = await ctx.admin.from(table).select("sort").eq("product_id", pid).order("sort", { ascending: false }).limit(1).maybeSingle();
    extra.sort = ((last as { sort: number } | null)?.sort ?? 0) + 1;
  }
  const { error } = await ctx.admin.from(table).insert({ ...v.value, ...extra, product_id: pid });
  if (error) return fail(error.code === "23505" ? "Diese Person ist bereits im Team." : "Speichern fehlgeschlagen.", error.code === "23505" ? 409 : 500);
  const detail = await loadDetail(ctx, params.slug);
  return detail ? done(detail, 201) : fail("Produkt nicht gefunden.", 404);
}

export async function PATCH(request: NextRequest, { params }: Ctx) {
  const auth = await requirePortal();
  if (!auth.ok) return auth.res;
  const { ctx } = auth;
  if (!canEditProducts(ctx)) return fail("Nur Admins dürfen Einträge ändern.", 403);
  if (!isItemKind(params.kind)) return fail("Unbekannter Bereich.", 404);
  const raw = await parse(request);
  if (!raw || typeof raw.id !== "string") return fail("Eintrag fehlt.");
  const pid = await productId(ctx.admin, params.slug);
  if (!pid) return fail("Produkt nicht gefunden.", 404);
  const v = validateItem(params.kind, raw, true);
  if (!v.ok) return fail(v.error);
  if (!Object.keys(v.value).length) return fail("Keine Änderung.");
  const { error } = await ctx.admin.from(ITEM_TABLES[params.kind]).update(v.value).eq("id", raw.id).eq("product_id", pid);
  if (error) return fail("Speichern fehlgeschlagen.", 500);
  const detail = await loadDetail(ctx, params.slug);
  return detail ? done(detail) : fail("Produkt nicht gefunden.", 404);
}

export async function DELETE(request: NextRequest, { params }: Ctx) {
  const auth = await requirePortal();
  if (!auth.ok) return auth.res;
  const { ctx } = auth;
  if (!canEditProducts(ctx)) return fail("Nur Admins dürfen Einträge ändern.", 403);
  if (!isItemKind(params.kind)) return fail("Unbekannter Bereich.", 404);
  const id = request.nextUrl.searchParams.get("id");
  if (!id) return fail("Eintrag fehlt.");
  const pid = await productId(ctx.admin, params.slug);
  if (!pid) return fail("Produkt nicht gefunden.", 404);
  const { error } = await ctx.admin.from(ITEM_TABLES[params.kind]).delete().eq("id", id).eq("product_id", pid);
  if (error) return fail("Löschen fehlgeschlagen.", 500);
  const detail = await loadDetail(ctx, params.slug);
  return detail ? done(detail) : fail("Produkt nicht gefunden.", 404);
}
