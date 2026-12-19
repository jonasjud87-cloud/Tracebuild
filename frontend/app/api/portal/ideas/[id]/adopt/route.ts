import { NextRequest } from "next/server";
import { IDEA_ID_RE } from "@/lib/ideas/mapping";
import { authorizeIdeaAction } from "@/lib/ideas/raters";
import { adoptIdea, done, errorResponse, fail, requirePortal } from "@/lib/ideas/server";

export const dynamic = "force-dynamic";

type Ctx = { params: { id: string } };

export async function POST(_req: NextRequest, { params }: Ctx) {
  const auth = await requirePortal();
  if (!auth.ok) return auth.res;
  if (!authorizeIdeaAction(auth.ctx.email, "admin")) return fail("Nur Admins dürfen Ideen übernehmen.", 403);
  if (!IDEA_ID_RE.test(params.id)) return fail("Ungültige ID.", 400);
  try {
    const r = await adoptIdea(auth.ctx, params.id);
    if (!r.ok) return fail(r.error, r.status);
    return done({ slug: r.slug }, 201);
  } catch (e) {
    return errorResponse(e);
  }
}
