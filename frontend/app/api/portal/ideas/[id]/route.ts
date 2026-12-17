import { NextRequest } from "next/server";
import { IDEA_ID_RE } from "@/lib/ideas/mapping";
import { done, errorResponse, fail, loadIdeaDetail, requirePortal } from "@/lib/ideas/server";

export const dynamic = "force-dynamic";

type Ctx = { params: { id: string } };

export async function GET(_req: NextRequest, { params }: Ctx) {
  const auth = await requirePortal();
  if (!auth.ok) return auth.res;
  if (!IDEA_ID_RE.test(params.id)) return fail("Ungültige ID.", 400);
  try {
    const detail = await loadIdeaDetail(auth.ctx, params.id);
    if (!detail) return fail("Idee nicht gefunden.", 404);
    return done(detail);
  } catch (e) {
    return errorResponse(e);
  }
}
