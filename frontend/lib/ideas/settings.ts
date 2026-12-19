/** Einstellungen des Ideen-Radars prüfen und abbilden. Rein. */
import type { Result } from "@/lib/products/validate";
import { IDEA_SOURCES, type IdeaSettings, type IdeaSource, type SourcesToggle } from "./types";

/** Schutz vor Tippfehlern (Entscheid 7). */
export const MAX_BUDGET_USD = 500;

const SUBREDDIT_RE = /^[A-Za-z0-9_]{2,21}$/;
const SE_SITE_RE = /^[a-z0-9][a-z0-9.-]{1,40}$/;

export const DEFAULT_SOURCES: SourcesToggle = { hn: true, reddit: true, stackexchange: true, gnews: true, websearch: true };

export type SettingsRow = {
  profile_text: string | null;
  keywords: string[] | null;
  subreddits: string[] | null;
  se_sites: string[] | null;
  sources: unknown;
  high_threshold: number | string;
  low_threshold: number | string;
  auto_elaborate: boolean;
  monthly_budget_usd: number | string | null;
  ideas_per_run: number;
};

export function readSources(v: unknown): SourcesToggle {
  const o = v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  const out = { ...DEFAULT_SOURCES };
  for (const k of IDEA_SOURCES) if (typeof o[k] === "boolean") out[k] = o[k] as boolean;
  return out;
}

const num = (v: number | string | null): number | null => {
  if (v === null) return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
};

export function toSettings(r: SettingsRow): IdeaSettings {
  return {
    profileText: r.profile_text ?? "",
    keywords: r.keywords ?? [],
    subreddits: r.subreddits ?? [],
    seSites: r.se_sites ?? [],
    sources: readSources(r.sources),
    highThreshold: num(r.high_threshold) ?? 8,
    lowThreshold: num(r.low_threshold) ?? 4,
    autoElaborate: r.auto_elaborate === true,
    monthlyBudgetUsd: num(r.monthly_budget_usd),
    ideasPerRun: r.ideas_per_run,
  };
}

export function toSettingsRow(s: IdeaSettings): Record<string, unknown> {
  return {
    profile_text: s.profileText || null,
    keywords: s.keywords,
    subreddits: s.subreddits,
    se_sites: s.seSites,
    sources: s.sources,
    high_threshold: s.highThreshold,
    low_threshold: s.lowThreshold,
    auto_elaborate: s.autoElaborate,
    monthly_budget_usd: s.monthlyBudgetUsd,
    ideas_per_run: s.ideasPerRun,
  };
}

const bad = (error: string): { ok: false; error: string } => ({ ok: false, error });

function stringList(v: unknown, max: number, test: (s: string) => boolean, label: string): Result<string[]> {
  if (!Array.isArray(v)) return bad(`${label}: Liste erwartet.`);
  if (v.length > max) return bad(`${label}: höchstens ${max} Einträge.`);
  const out: string[] = [];
  for (const x of v) {
    if (typeof x !== "string") return bad(`${label}: nur Text erlaubt.`);
    const t = x.trim();
    if (!t) continue;
    if (!test(t)) return bad(`${label}: «${t.slice(0, 40)}» ist ungültig.`);
    if (!out.includes(t)) out.push(t);
  }
  return { ok: true, value: out };
}

function threshold(v: unknown, label: string): Result<number> {
  if (typeof v !== "number" || !Number.isFinite(v) || v < 1 || v > 10 || Math.round(v * 2) !== v * 2) {
    return bad(`${label}: Zahl von 1 bis 10 in Schritten von 0.5.`);
  }
  return { ok: true, value: v };
}

/** Teil-Update gegen die aktuellen Einstellungen; Ergebnis ist der vollständige neue Stand. */
export function validateSettings(raw: unknown, current: IdeaSettings): Result<IdeaSettings> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return bad("Ungültige Einstellungen.");
  const o = raw as Record<string, unknown>;
  const next: IdeaSettings = { ...current, sources: { ...current.sources } };
  const has = (k: string) => o[k] !== undefined;

  if (has("profileText")) {
    if (o.profileText !== null && typeof o.profileText !== "string") return bad("Suchprofil: Text erwartet.");
    const t = (o.profileText ?? "").toString().trim();
    if (t.length > 4000) return bad("Suchprofil: höchstens 4000 Zeichen.");
    next.profileText = t;
  }
  if (has("keywords")) {
    const r = stringList(o.keywords, 15, (s) => s.length <= 60, "Keywords");
    if (!r.ok) return r;
    next.keywords = r.value;
  }
  if (has("subreddits")) {
    const r = stringList(o.subreddits, 6, (s) => SUBREDDIT_RE.test(s), "Subreddits");
    if (!r.ok) return r;
    next.subreddits = r.value;
  }
  if (has("seSites")) {
    const r = stringList(o.seSites, 6, (s) => SE_SITE_RE.test(s), "Stack-Exchange-Sites");
    if (!r.ok) return r;
    next.seSites = r.value;
  }
  if (has("sources")) {
    const s = o.sources;
    if (!s || typeof s !== "object" || Array.isArray(s)) return bad("Quellen: Objekt erwartet.");
    const keys = Object.keys(s);
    if (keys.length !== IDEA_SOURCES.length || !IDEA_SOURCES.every((k) => typeof (s as Record<string, unknown>)[k] === "boolean")) {
      return bad("Quellen: genau hn, reddit, stackexchange, gnews und websearch als ja/nein.");
    }
    next.sources = Object.fromEntries(IDEA_SOURCES.map((k) => [k, (s as Record<IdeaSource, boolean>)[k]])) as SourcesToggle;
  }
  if (has("highThreshold")) {
    const r = threshold(o.highThreshold, "Schwelle hoch");
    if (!r.ok) return r;
    next.highThreshold = r.value;
  }
  if (has("lowThreshold")) {
    const r = threshold(o.lowThreshold, "Schwelle tief");
    if (!r.ok) return r;
    next.lowThreshold = r.value;
  }
  if (next.lowThreshold >= next.highThreshold) return bad("Schwelle tief muss unter Schwelle hoch liegen.");
  if (has("autoElaborate")) {
    if (typeof o.autoElaborate !== "boolean") return bad("Automatisch ausarbeiten: ja oder nein.");
    next.autoElaborate = o.autoElaborate;
  }
  if (o.monthlyBudgetUsd !== undefined) {
    const v = o.monthlyBudgetUsd;
    if (v === null) next.monthlyBudgetUsd = null;
    else if (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > MAX_BUDGET_USD) {
      return bad(`Monatsbudget: leer oder 0 bis ${MAX_BUDGET_USD} USD.`);
    } else next.monthlyBudgetUsd = Math.round(v * 100) / 100;
  }
  if (has("ideasPerRun")) {
    const v = o.ideasPerRun;
    if (typeof v !== "number" || !Number.isInteger(v) || v < 1 || v > 20) return bad("Ideen je Lauf: 1 bis 20.");
    next.ideasPerRun = v;
  }
  return { ok: true, value: next };
}
