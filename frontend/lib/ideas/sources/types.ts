/** Gemeinsame Typen und HTTP-Hilfe der Quellen. Rein, fetch wird injiziert. */
import type { IdeaSource } from "../types";

export type FetchFn = (input: string, init?: RequestInit) => Promise<Response>;

export type SourceDeps = {
  fetchFn: FetchFn;
  now: () => Date;
  env: Readonly<Record<string, string | undefined>>;
};

/** Nur was wir brauchen. Bewusst ohne Autor, Benutzername oder Profil. */
export type RawSignal = {
  source: IdeaSource;
  url: string;
  title: string;
  snippet: string | null;
  points: number | null;
  comments: number | null;
  publishedAt: string | null;
};

export type SourceResult = { signals: RawSignal[]; error?: string };

export const MAX_PER_SOURCE = 50;
export const REQUEST_TIMEOUT_MS = 15_000;
/** Generisch, ohne Mail oder Personennamen. */
export const USER_AGENT = "tracebuild-ideen-radar/1.0";

export const WEEK_SECONDS = 7 * 24 * 3600;

export type JsonResult = { ok: true; data: unknown } | { ok: false; error: string };

/** JSON holen, nie werfen. Fehlertext ohne Antworttext, URL oder Zugangsdaten. */
export async function getJson(deps: SourceDeps, url: string, init: RequestInit = {}): Promise<JsonResult> {
  try {
    const res = await deps.fetchFn(url, {
      ...init,
      headers: { "User-Agent": USER_AGENT, Accept: "application/json", ...(init.headers as Record<string, string> | undefined) },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
    return { ok: true, data: (await res.json()) as unknown };
  } catch (e) {
    const name = e instanceof Error ? e.name : "";
    return { ok: false, error: name === "TimeoutError" || name === "AbortError" ? "Zeitüberschreitung" : "Netzwerkfehler" };
  }
}

export async function getText(deps: SourceDeps, url: string): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  try {
    const res = await deps.fetchFn(url, { headers: { "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
    return { ok: true, text: await res.text() };
  } catch (e) {
    const name = e instanceof Error ? e.name : "";
    return { ok: false, error: name === "TimeoutError" || name === "AbortError" ? "Zeitüberschreitung" : "Netzwerkfehler" };
  }
}

type Obj = Record<string, unknown>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown): string => (typeof v === "string" ? v : "");
export const numOrNull = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

export function isoFromSeconds(v: unknown): string | null {
  const n = numOrNull(v);
  return n === null ? null : new Date(n * 1000).toISOString();
}

/** Mehrere Fehler zu einem knappen Text. */
export function joinErrors(errors: string[]): string | undefined {
  const uniq = Array.from(new Set(errors));
  return uniq.length ? uniq.slice(0, 3).join(", ").slice(0, 200) : undefined;
}
