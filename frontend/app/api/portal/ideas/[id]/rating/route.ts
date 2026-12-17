import { NextRequest } from "next/server";
import { waitUntil } from "@vercel/functions";
import { createIdeaDeps } from "@/lib/ideas/deps";
import { advanceElaboration } from "@/lib/ideas/elaborate";
import { IDEA_ID_RE } from "@/lib/ideas/mapping";
import { authorizeIdeaAction } from "@/lib/ideas/raters";
import { validateRating } from "@/lib/ideas/ratings";
import { done, errorResponse, fail, loadIdeaDetail, requirePortal, submitRating } from "@/lib/ideas/server";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

type Ctx = { params: { id: string } };

export async function PUT(request: NextRequest, { params }: Ctx) {
  const startedAt = Date.now();
  const auth = await requirePortal();
  if (!auth.ok) return auth.res;
  const { ctx } = auth;
  if (!authorizeIdeaAction(ctx.email, "rate")) return fail("Du kannst lesen, aber nicht bewerten.", 403);
  if (!IDEA_ID_RE.test(params.id)) return fail("Ungültige ID.", 400);
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return fail("Ungültiger JSON-Body.");
  }
  const v = validateRating(raw);
  if (!v.ok) return fail(v.error);
  try {
    const r = await submitRating(ctx, params.id, v.value);
    if (!r.ok) return fail(r.error, r.status);
    if (r.elaborateIdeaId) {
      const id = r.elaborateIdeaId;
      // waitUntil teilt sich die 300 s mit der Anfrage.
      waitUntil(
        advanceElaboration(createIdeaDeps(ctx.admin), id, startedAt + 270_000).catch((e) => {
          console.error("Ausarbeitung nach Bewertung", id, e instanceof Error ? e.name : "unbekannt");
        }),
      );
    }
    const detail = await loadIdeaDetail(ctx, params.id);
    return done(detail);
  } catch (e) {
    return errorResponse(e);
  }
}
