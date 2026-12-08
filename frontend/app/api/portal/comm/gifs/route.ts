import { NextRequest } from "next/server";
import { done, fail, requirePortal } from "@/lib/comm/server";

export const dynamic = "force-dynamic";

type GiphyImage = { url?: string };
type GiphyItem = { id: string; title?: string; images?: { fixed_height?: GiphyImage; fixed_height_small?: GiphyImage; fixed_width_small?: GiphyImage } };

export async function GET(request: NextRequest) {
  const auth = await requirePortal();
  if (!auth.ok) return auth.res;
  const key = process.env.GIPHY_API_KEY;
  if (!key) return fail("GIF-Suche ist noch nicht eingerichtet (GIPHY_API_KEY fehlt).", 503);

  const q = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 60);
  const url = new URL(`https://api.giphy.com/v1/gifs/${q ? "search" : "trending"}`);
  url.searchParams.set("api_key", key);
  url.searchParams.set("limit", "24");
  url.searchParams.set("rating", "pg");
  if (q) {
    url.searchParams.set("q", q);
    url.searchParams.set("lang", "de");
  }
  try {
    const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(8000) });
    if (!res.ok) return fail("GIF-Dienst antwortet nicht.", 502);
    const json = (await res.json()) as { data?: GiphyItem[] };
    const items = (json.data ?? [])
      .map((g) => ({ id: g.id, title: g.title ?? "", url: g.images?.fixed_height?.url ?? "", preview: g.images?.fixed_height_small?.url ?? g.images?.fixed_width_small?.url ?? g.images?.fixed_height?.url ?? "" }))
      .filter((g) => /^https:\/\/media\d*\.giphy\.com\//.test(g.url) && /^https:\/\/media\d*\.giphy\.com\//.test(g.preview));
    return done(items);
  } catch {
    return fail("GIF-Dienst nicht erreichbar.", 502);
  }
}
