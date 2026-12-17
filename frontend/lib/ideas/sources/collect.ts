/** Freie Quellen parallel abrufen und normalisieren. Fehler einer Quelle stoppen den Lauf nicht. Rein. */
import { safeUrl, urlKey } from "../normalize";
import type { IdeaSettings, IdeaSource } from "../types";
import { fetchGnews } from "./gnews";
import { fetchHn } from "./hn";
import { fetchReddit } from "./reddit";
import { fetchStackExchange } from "./stackexchange";
import type { RawSignal, SourceDeps, SourceResult } from "./types";

export type NormalizedSignal = RawSignal & { urlKey: string };
export type CollectResult = { signals: NormalizedSignal[]; errors: Partial<Record<IdeaSource, string>>; counts: Partial<Record<IdeaSource, number>> };

type FreeSource = Exclude<IdeaSource, "websearch">;
const FETCHERS: Record<FreeSource, (d: SourceDeps, s: IdeaSettings) => Promise<SourceResult>> = {
  hn: fetchHn,
  reddit: fetchReddit,
  stackexchange: fetchStackExchange,
  gnews: fetchGnews,
};

const cut = (s: string | null, max: number) => (s ? s.replace(/\s+/g, " ").trim().slice(0, max) : null);

/** Gültige http(s)-Links, gekürzt, je URL-Schlüssel einmal. */
export function normalizeSignals(raw: readonly RawSignal[]): NormalizedSignal[] {
  const seen = new Set<string>();
  const out: NormalizedSignal[] = [];
  for (const s of raw) {
    const url = safeUrl(s.url);
    const key = urlKey(url);
    const title = cut(s.title, 300);
    if (!url || !key || !title || seen.has(key)) continue;
    seen.add(key);
    out.push({ ...s, url, urlKey: key, title, snippet: cut(s.snippet, 500) });
  }
  return out;
}

export async function collectFree(deps: SourceDeps, settings: IdeaSettings): Promise<CollectResult> {
  const active = (Object.keys(FETCHERS) as FreeSource[]).filter((k) => settings.sources[k]);
  const results = await Promise.allSettled(active.map((k) => FETCHERS[k](deps, settings)));
  const raw: RawSignal[] = [];
  const errors: CollectResult["errors"] = {};
  const counts: CollectResult["counts"] = {};
  results.forEach((r, i) => {
    const k = active[i];
    if (r.status === "fulfilled") {
      raw.push(...r.value.signals);
      counts[k] = r.value.signals.length;
      if (r.value.error) errors[k] = r.value.error;
    } else {
      counts[k] = 0;
      errors[k] = "Quelle fehlgeschlagen";
    }
  });
  return { signals: normalizeSignals(raw), errors, counts };
}
