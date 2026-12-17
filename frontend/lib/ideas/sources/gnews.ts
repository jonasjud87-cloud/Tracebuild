/** Google News RSS (Schweiz, Deutsch), geparst mit rss.ts. */
import { parseRss } from "../rss";
import type { IdeaSettings } from "../types";
import { getText, joinErrors, MAX_PER_SOURCE, type RawSignal, type SourceDeps, type SourceResult } from "./types";

const MAX_KEYWORDS = 3;

export async function fetchGnews(deps: SourceDeps, settings: IdeaSettings): Promise<SourceResult> {
  const signals: RawSignal[] = [];
  const errors: string[] = [];
  for (const kw of settings.keywords.slice(0, MAX_KEYWORDS)) {
    const q = encodeURIComponent(`${kw} when:7d`);
    const r = await getText(deps, `https://news.google.com/rss/search?q=${q}&hl=de&gl=CH&ceid=CH:de`);
    if (!r.ok) {
      errors.push(r.error);
      continue;
    }
    for (const it of parseRss(r.text)) {
      const t = it.pubDate ? Date.parse(it.pubDate) : Number.NaN;
      signals.push({
        source: "gnews",
        url: it.link,
        title: it.title,
        snippet: it.description || null,
        points: null,
        comments: null,
        publishedAt: Number.isFinite(t) ? new Date(t).toISOString() : null,
      });
    }
  }
  return { signals: signals.slice(0, MAX_PER_SOURCE), error: joinErrors(errors) };
}
