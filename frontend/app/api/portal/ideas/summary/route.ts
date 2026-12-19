import { countToRate, done, errorResponse, requirePortal } from "@/lib/ideas/server";

export const dynamic = "force-dynamic";

/** Für die Kachel auf der Hub-Startseite: offene Bewertungen der eigenen Person. */
export async function GET() {
  const auth = await requirePortal();
  if (!auth.ok) return auth.res;
  try {
    return done({ toRate: await countToRate(auth.ctx) });
  } catch (e) {
    return errorResponse(e);
  }
}
