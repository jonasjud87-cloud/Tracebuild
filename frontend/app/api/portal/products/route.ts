import { NextRequest } from "next/server";
import { canEditProducts, done, fail, loadSummaries, requirePortal } from "@/lib/products/server";
import { slugify, validateProduct } from "@/lib/products/validate";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requirePortal();
  if (!auth.ok) return auth.res;
  const products = await loadSummaries(auth.ctx);
  return done({ products, canEdit: canEditProducts(auth.ctx) });
}

export async function POST(request: NextRequest) {
  const auth = await requirePortal();
  if (!auth.ok) return auth.res;
  const { ctx } = auth;
  if (!canEditProducts(ctx)) return fail("Nur Admins dürfen Produkte anlegen.", 403);
  let raw: Record<string, unknown>;
  try {
    raw = (await request.json()) as Record<string, unknown>;
  } catch {
    return fail("Ungültiger JSON-Body.");
  }
  const v = validateProduct(raw, false);
  if (!v.ok) return fail(v.error);
  const base = slugify(String(v.value.name));
  let slug = base;
  for (let i = 2; i < 20; i++) {
    const { data } = await ctx.admin.from("hub_products").select("id").eq("slug", slug).maybeSingle();
    if (!data) break;
    slug = `${base}-${i}`.slice(0, 49);
  }
  const { data: last } = await ctx.admin.from("hub_products").select("sort").order("sort", { ascending: false }).limit(1).maybeSingle();
  const { data, error } = await ctx.admin
    .from("hub_products")
    .insert({ ...v.value, slug, sort: ((last as { sort: number } | null)?.sort ?? 0) + 1 })
    .select("slug")
    .single();
  if (error || !data) return fail("Produkt konnte nicht angelegt werden.", 500);
  return done({ slug: (data as { slug: string }).slug }, 201);
}
