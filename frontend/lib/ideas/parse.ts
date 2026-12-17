/**
 * Modellantworten und Suchergebnisse prüfen. Rein.
 * Das Modell liefert nur IDs; unbekannte IDs werden verworfen. URLs stammen nie aus Modelltext,
 * sondern aus Ergebnisblöcken der Websuche.
 */
import type { Result } from "@/lib/products/validate";
import { safeUrl, urlKey } from "./normalize";
import { PlanZ, PrefilterZ, SynthIdeaZ, SynthZ } from "./schemas";
import type { AiAssessment, IdeaPlan, Region, Segment } from "./types";

export function parseJsonText(text: string): Result<unknown> {
  try {
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch {
    return { ok: false, error: "Antwort ist kein gültiges JSON." };
  }
}

const cut = (s: string, max: number) => s.replace(/\s+/g, " ").trim().slice(0, max);
const clamp = (v: number) => (Number.isFinite(v) ? Math.min(10, Math.max(1, Math.round(v))) : 5);

export function parsePrefilter(json: unknown, ids: ReadonlySet<string>): Result<Map<string, string>> {
  const r = PrefilterZ.safeParse(json);
  if (!r.success) return { ok: false, error: "Vorfilter-Antwort hat ein unerwartetes Format." };
  const out = new Map<string, string>();
  for (const k of r.data.keep) if (ids.has(k.id)) out.set(k.id, cut(k.reason, 160));
  return { ok: true, value: out };
}

export type ParsedIdea = {
  title: string;
  summary: string;
  targetGroup: string;
  whyNow: string;
  segment: Segment | null;
  region: Region | null;
  signalIds: string[];
  existingRef: string | null;
  ai: AiAssessment;
};

export function parseSynth(json: unknown, signalIds: ReadonlySet<string>, existingRefs: ReadonlySet<string>, n: number): Result<ParsedIdea[]> {
  const top = SynthZ.safeParse(json);
  if (!top.success) return { ok: false, error: "Verdichtungs-Antwort hat ein unerwartetes Format." };
  const out: ParsedIdea[] = [];
  for (const raw of top.data.ideas) {
    if (out.length >= n) break;
    const r = SynthIdeaZ.safeParse(raw);
    if (!r.success) continue;
    const d = r.data;
    const ids = Array.from(new Set(d.signal_ids.filter((id) => signalIds.has(id))));
    if (!ids.length) continue;
    const title = cut(d.title, 120);
    if (!title) continue;
    out.push({
      title,
      summary: cut(d.summary, 1200),
      targetGroup: cut(d.target_group, 300),
      whyNow: cut(d.why_now, 600),
      segment: d.segment,
      region: d.region,
      signalIds: ids,
      existingRef: d.existing_ref && existingRefs.has(d.existing_ref) ? d.existing_ref : null,
      ai: { problem: clamp(d.ai.problem), markt: clamp(d.ai.markt), machbarkeit: clamp(d.ai.machbarkeit), begruendung: cut(d.ai.begruendung, 600) },
    });
  }
  return { ok: true, value: out };
}

export const ONEPAGER_MAX_FEATURES = 5;
export const ONEPAGER_MAX_COMPETITORS = 5;

/** Onepager. Konkurrenz-Links nur, wenn sie als Suchtreffer oder Zitat vorkamen; sonst «unbestätigt» ohne Link. */
export function parsePlan(json: unknown, allowedUrls: Iterable<string>): Result<IdeaPlan> {
  const r = PlanZ.safeParse(json);
  if (!r.success) return { ok: false, error: "Onepager-Antwort hat ein unerwartetes Format." };
  const allowed = new Set<string>();
  for (const u of Array.from(allowedUrls)) {
    const k = urlKey(u);
    if (k) allowed.add(k);
  }
  const p = r.data;
  return {
    ok: true,
    value: {
      problem: cut(p.problem, 800),
      zielgruppe: cut(p.zielgruppe, 400),
      loesung: cut(p.loesung, 600),
      features: p.features.map((x) => cut(x, 200)).filter(Boolean).slice(0, ONEPAGER_MAX_FEATURES),
      konkurrenz: p.konkurrenz.slice(0, ONEPAGER_MAX_COMPETITORS).map((c) => {
        const safe = c.url ? safeUrl(c.url) : null;
        const confirmed = safe !== null && safe.startsWith("https://") && allowed.has(urlKey(safe) ?? "");
        return { name: cut(c.name, 120), url: confirmed ? safe : null, unbestaetigt: !confirmed, beschreibung: cut(c.beschreibung, 300) };
      }),
      monetarisierung: cut(p.monetarisierung, 400),
      groesstes_risiko: cut(p.groesstes_risiko, 400),
      naechster_schritt: cut(p.naechster_schritt, 400),
    },
  };
}

// ── Suchergebnisse aus Content-Blöcken ───────────────────────────────────────────

export type SearchHit = { url: string; title: string; snippet: string | null; via: "search" | "citation" };

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const strOf = (v: unknown) => (typeof v === "string" ? v : "");

function hostTitle(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/**
 * Bestätigte URLs aus der Websuche. Gezählt werden nur:
 * - web_search_tool_result (content Liste; Fehler kommt als Objekt und wird übersprungen)
 * - text.citations vom Typ web_search_result_location (mit cited_text)
 * Nicht gezählt: stdout von code_execution / bash_code_execution (dynamische Filterung) und
 * web_fetch_tool_result. stdout ist vom Modell geschriebener Text; eine eingeschleuste URL
 * aus einer Suchseite würde sonst als bestätigte Konkurrenz erscheinen.
 */
export function extractSearchResults(content: readonly unknown[]): SearchHit[] {
  const byKey = new Map<string, SearchHit>();
  const add = (rawUrl: string, title: string, snippet: string | null, via: SearchHit["via"]) => {
    const url = safeUrl(rawUrl);
    const key = urlKey(url);
    if (!url || !key) return;
    const prev = byKey.get(key);
    if (!prev) {
      byKey.set(key, { url, title: cut(title || hostTitle(url), 300), snippet: snippet ? cut(snippet, 500) : null, via });
      return;
    }
    if (!prev.snippet && snippet) prev.snippet = cut(snippet, 500);
  };

  for (const block of content) {
    if (!isObj(block)) continue;
    const type = strOf(block.type);
    if (type === "web_search_tool_result") {
      if (!Array.isArray(block.content)) continue;
      for (const r of block.content) if (isObj(r) && r.type === "web_search_result") add(strOf(r.url), strOf(r.title), null, "search");
    } else if (type === "text" && Array.isArray(block.citations)) {
      for (const c of block.citations) {
        if (isObj(c) && c.type === "web_search_result_location") add(strOf(c.url), strOf(c.title), strOf(c.cited_text) || null, "citation");
      }
    }
  }
  return Array.from(byKey.values());
}
