import { NextRequest } from "next/server";
import { canEditProducts, done, fail, insertProduct, loadSummaries, requirePortal } from "@/lib/products/server";
import { validateProduct } from "@/lib/products/validate";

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
  const created = await insertProduct(ctx, v.value);
  if (!created) return fail("Produkt konnte nicht angelegt werden.", 500);
  return done({ slug: created.slug }, 201);
}
