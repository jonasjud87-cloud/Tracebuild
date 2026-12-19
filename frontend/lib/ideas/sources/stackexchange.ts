/** Stack Exchange API 2.3. Kein owner. backoff und quota_remaining werden beachtet. */
import { plainText } from "../rss";
import type { IdeaSettings } from "../types";
import { getJson, isObj, isoFromSeconds, joinErrors, MAX_PER_SOURCE, numOrNull, str, WEEK_SECONDS, type RawSignal, type SourceDeps, type SourceResult } from "./types";

const MAX_KEYWORDS = 3;
const MAX_SITES = 3;
const SITE_RE = /^[a-z0-9][a-z0-9.-]{1,40}$/;

export async function fetchStackExchange(deps: SourceDeps, settings: IdeaSettings): Promise<SourceResult> {
  const from = Math.floor(deps.now().getTime() / 1000) - WEEK_SECONDS;
  const signals: RawSignal[] = [];
  const errors: string[] = [];
  const sites = settings.seSites.filter((s) => SITE_RE.test(s)).slice(0, MAX_SITES);
  outer: for (const site of sites) {
    for (const kw of settings.keywords.slice(0, MAX_KEYWORDS)) {
      const q = new URLSearchParams({ order: "desc", sort: "votes", q: kw, site, fromdate: String(from), pagesize: "20" });
      const r = await getJson(deps, `https://api.stackexchange.com/2.3/search/advanced?${q.toString()}`);
      if (!r.ok) {
        errors.push(r.error);
        continue;
      }
      const d = isObj(r.data) ? r.data : {};
      const items = Array.isArray(d.items) ? d.items : [];
      for (const it of items) {
        if (!isObj(it)) continue;
        const title = plainText(str(it.title));
        const link = str(it.link);
        if (!title || !link) continue;
        signals.push({
          source: "stackexchange",
          url: link,
          title,
          snippet: null,
          points: numOrNull(it.score),
          comments: numOrNull(it.answer_count),
          publishedAt: isoFromSeconds(it.creation_date),
        });
      }
      // Die API verlangt Pause bzw. das Tageskontingent ist fast aufgebraucht: für diesen Lauf aufhören.
      const backoff = numOrNull(d.backoff);
      const quota = numOrNull(d.quota_remaining);
      if ((backoff !== null && backoff > 0) || (quota !== null && quota < 5)) {
        errors.push("backoff");
        break outer;
      }
    }
  }
  return { signals: signals.slice(0, MAX_PER_SOURCE), error: joinErrors(errors) };
}
