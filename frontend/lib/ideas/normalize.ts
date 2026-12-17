/** URL- und Titel-Normalisierung für Dedup ohne Datenbank-Erweiterung. Rein. */

const TRACKING = /^(utm_.*|fbclid|gclid|ref|ref_src|mc_cid|mc_eid)$/i;

/** Normalisierter Schlüssel. null bei ungültiger URL oder anderem Protokoll als http(s). */
export function urlKey(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== "string") return null;
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  if (!u.hostname) return null;
  u.hash = "";
  for (const k of Array.from(u.searchParams.keys())) if (TRACKING.test(k)) u.searchParams.delete(k);
  u.searchParams.sort();
  const host = u.hostname.toLowerCase().replace(/^www\./, "");
  const path = u.pathname.replace(/\/+$/, "");
  const q = u.searchParams.toString();
  return `${host}${u.port ? `:${u.port}` : ""}${path}${q ? `?${q}` : ""}`.slice(0, 500);
}

/** Sichere, anzeigbare URL (nur http/https) oder null. */
export function safeUrl(raw: string | null | undefined): string | null {
  if (!urlKey(raw)) return null;
  try {
    const u = new URL((raw as string).trim());
    u.hash = "";
    return u.toString().slice(0, 500);
  } catch {
    return null;
  }
}

const STOP = new Set([
  // de
  "der", "die", "das", "den", "dem", "des", "ein", "eine", "einen", "einem", "einer", "und", "oder", "mit", "fuer", "von",
  "zu", "zum", "zur", "im", "in", "am", "an", "auf", "aus", "bei", "ohne", "als", "wie", "per", "ueber", "nach",
  // en
  "the", "a", "an", "and", "or", "for", "of", "to", "with", "on", "in", "at", "by", "from", "as", "via", "your", "app",
]);

export function titleTokens(t: string): Set<string> {
  const base = (t ?? "")
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 1 && !STOP.has(w));
  return new Set(base);
}

export function titleKey(t: string): string {
  return Array.from(titleTokens(t)).sort().join(" ").slice(0, 300);
}

export function jaccard(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  a.forEach((x) => {
    if (b.has(x)) inter++;
  });
  return inter / (a.size + b.size - inter);
}

export function findDuplicate<T extends { title: string }>(title: string, existing: readonly T[], threshold = 0.6): T | null {
  const t = titleTokens(title);
  let best: { item: T; score: number } | null = null;
  for (const e of existing) {
    const s = jaccard(t, titleTokens(e.title));
    if (s >= threshold && (!best || s > best.score)) best = { item: e, score: s };
  }
  return best?.item ?? null;
}
