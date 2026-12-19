/** Hacker News über die Algolia-API. Übernommen werden nur Titel, Link und Zahlen, kein Autor. */
import type { IdeaSettings } from "../types";
import { getJson, isObj, joinErrors, MAX_PER_SOURCE, numOrNull, str, WEEK_SECONDS, type RawSignal, type SourceDeps, type SourceResult } from "./types";

const MAX_KEYWORDS = 5;

export async function fetchHn(deps: SourceDeps, settings: IdeaSettings): Promise<SourceResult> {
  const since = Math.floor(deps.now().getTime() / 1000) - WEEK_SECONDS;
  const signals: RawSignal[] = [];
  const errors: string[] = [];
  for (const kw of settings.keywords.slice(0, MAX_KEYWORDS)) {
    const q = new URLSearchParams({ query: kw, tags: "(story,ask_hn,show_hn)", numericFilters: `created_at_i>${since}`, hitsPerPage: "20" });
    const r = await getJson(deps, `https://hn.algolia.com/api/v1/search_by_date?${q.toString()}`);
    if (!r.ok) {
      errors.push(r.error);
      continue;
    }
    const hits = isObj(r.data) && Array.isArray(r.data.hits) ? r.data.hits : [];
    for (const h of hits) {
      if (!isObj(h)) continue;
      const title = str(h.title).trim();
      const id = str(h.objectID);
      if (!title || !id) continue;
      signals.push({
        source: "hn",
        url: str(h.url) || `https://news.ycombinator.com/item?id=${encodeURIComponent(id)}`,
        title,
        snippet: null,
        points: numOrNull(h.points),
        comments: numOrNull(h.num_comments),
        publishedAt: str(h.created_at) || null,
      });
    }
  }
  return { signals: signals.slice(0, MAX_PER_SOURCE), error: joinErrors(errors) };
}
