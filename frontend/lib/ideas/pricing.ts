/**
 * Preise der Modelle des Ideen-Radars (USD je Million Tokens). Rein.
 * Eigene Tabelle, weil PRICES in analysis-engine.ts die 5.5-Modelle nicht kennt und still zurückfällt.
 * Unbekanntes Modell wirft: Lieber kein Aufruf als falsch gebuchte Kosten.
 */

export const IDEA_MODELS = {
  haiku: "claude-haiku-5-5",
  sonnet: "claude-sonnet-5-5",
} as const;

export type IdeaModel = (typeof IDEA_MODELS)[keyof typeof IDEA_MODELS];

type Tier = { input: number; output: number; cacheRead: number };
type ModelPrice = { base: Tier; /** ab dieser Zahl Prompt-Tokens gilt `long` für den ganzen Aufruf */ longFrom?: number; long?: Tier };

// Opus wird im Ideen-Radar nicht verwendet (Onepager mit Sonnet), deshalb ohne Preis: Aufruf würde werfen.
// Cache-Reads: Sonnet 5.5 laut Preisliste. Haiku 5.5 mit 0.1 × Input als obere Schätzung.
export const PRICES: Record<IdeaModel, ModelPrice> = {
  "claude-haiku-5-5": {
    base: { input: 0.1, output: 0.5, cacheRead: 0.01 },
    longFrom: 100_000,
    long: { input: 0.5, output: 2.5, cacheRead: 0.05 },
  },
  "claude-sonnet-5-5": { base: { input: 2, output: 10, cacheRead: 0.1 } },
};

export const CACHE_WRITE_FACTOR = 1.25;
/** Websuche 10 USD je 1000 Suchen. */
export const WEB_SEARCH_USD = 0.01;
/**
 * Konservative Obergrenze, wie viele Input-Tokens eine Suche dem Kontext hinzufügt (Trefferliste mit
 * Auszügen, bei dynamischer Filterung plus Code und stdout). Bewusst hoch: zu hoch reserviert nur früher.
 */
export const SEARCH_INPUT_TOKENS = 40_000;

export type CallUsage = {
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens: number;
  cache_write_tokens: number;
  web_search_requests: number;
};

export function isIdeaModel(m: string): m is IdeaModel {
  return Object.prototype.hasOwnProperty.call(PRICES, m);
}

function priceOf(model: string): ModelPrice {
  if (!isIdeaModel(model)) throw new Error(`Kein Preis für Modell ${model}`);
  return PRICES[model];
}

/** Preisstufe je Aufruf: zählt Input inklusive Cache-Reads und -Writes. */
export function tierFor(model: string, promptTokens: number): Tier {
  const p = priceOf(model);
  return p.long && p.longFrom !== undefined && promptTokens > p.longFrom ? p.long : p.base;
}

const n = (v: number) => (Number.isFinite(v) && v > 0 ? v : 0);

export function callCost(model: string, usage: CallUsage): number {
  const input = n(usage.input_tokens);
  const read = n(usage.cache_read_tokens);
  const write = n(usage.cache_write_tokens);
  const t = tierFor(model, input + read + write);
  const tokens = input * t.input + write * t.input * CACHE_WRITE_FACTOR + read * t.cacheRead + n(usage.output_tokens) * t.output;
  return tokens / 1_000_000 + n(usage.web_search_requests) * WEB_SEARCH_USD;
}

export type ReserveArgs = { estInputTokens: number; maxTokens: number; maxSearches?: number };

/**
 * Obere Schranke für einen Aufruf, Input ohne Cache-Rabatt.
 * Mit Server-Tools läuft der Aufruf in Iterationen: Nach jeder Suche wird der ganze bisherige Kontext erneut
 * als Input abgerechnet. Bei s Suchen: Basis × (s + 1) + Σ k=1..s (k × SEARCH_INPUT_TOKENS).
 * Output ist über alle Iterationen durch max_tokens begrenzt, zählt in den s Folge-Iterationen aber als Input mit.
 */
export function reserveInputTokens(a: ReserveArgs): number {
  const s = Math.max(0, Math.floor(a.maxSearches ?? 0));
  const base = Math.max(0, a.estInputTokens);
  return base * (s + 1) + SEARCH_INPUT_TOKENS * ((s * (s + 1)) / 2) + s * Math.max(0, a.maxTokens);
}

export function reserveFor(model: string, a: ReserveArgs): number {
  const searches = Math.max(0, Math.floor(a.maxSearches ?? 0));
  const cost = callCost(model, {
    input_tokens: reserveInputTokens(a),
    output_tokens: a.maxTokens,
    cache_read_tokens: 0,
    cache_write_tokens: 0,
    web_search_requests: searches,
  });
  return Math.ceil(cost * 10_000) / 10_000;
}
