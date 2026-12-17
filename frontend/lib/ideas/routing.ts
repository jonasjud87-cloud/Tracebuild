/**
 * Routing nach der blinden Bewertung. Rein.
 * Personen-Note = Mittel der drei Kriterien. Hoch = Mittel über alle Personen ≥ Schwelle hoch,
 * Tief = jede Personen-Note ≤ Schwelle tief. Reihenfolge Joker → Hoch → Tief → Mittel.
 * Gerechnet wird ganzzahlig (Schwellen × 10), damit 8.0 nicht an Gleitkomma scheitert.
 */
import type { IdeaStatus, RatingScores, RoutedReason } from "./types";

export type RoutingRating = RatingScores & { personKey: string; label?: string; joker: boolean; comment?: string | null };

export type RouteDecision =
  | { complete: false }
  | { complete: true; reason: RoutedReason; status: IdeaStatus };

export type RouteOptions = { high: number; low: number; autoElaborate: boolean };

function checkScore(v: number): number {
  if (!Number.isInteger(v) || v < 1 || v > 10) throw new Error(`Ungültige Note: ${v}`);
  return v;
}

export function personScoreSum(r: RatingScores): number {
  return checkScore(r.problem) + checkScore(r.markt) + checkScore(r.machbarkeit);
}

const tenth = (v: number) => Math.round(v * 10);

export function decideRoute(ratings: readonly RoutingRating[], keys: readonly string[], opts: RouteOptions): RouteDecision {
  if (!keys.length) return { complete: false };
  const byKey = new Map<string, RoutingRating>();
  for (const r of ratings) if (keys.includes(r.personKey)) byKey.set(r.personKey, r);
  if (keys.some((k) => !byKey.has(k))) return { complete: false };

  const rel = keys.map((k) => byKey.get(k) as RoutingRating);
  const sums = rel.map(personScoreSum);
  const elaborate: IdeaStatus = opts.autoElaborate ? "ausarbeitung" : "bereit_zur_ausarbeitung";

  if (rel.some((r) => r.joker)) return { complete: true, reason: "joker", status: elaborate };
  const total = sums.reduce((a, b) => a + b, 0);
  if (total * 10 >= tenth(opts.high) * 3 * rel.length) return { complete: true, reason: "hoch", status: elaborate };
  if (sums.every((s) => s * 10 <= tenth(opts.low) * 3)) return { complete: true, reason: "tief", status: "archiviert" };
  return { complete: true, reason: "mittel", status: "backlog" };
}

/** Kommentare mit Namen für das Archiv; dienen später als Negativbeispiele. */
export function archiveNote(ratings: readonly RoutingRating[]): string {
  return ratings
    .filter((r) => r.comment && r.comment.trim())
    .map((r) => `${r.label ?? r.personKey}: ${(r.comment ?? "").trim()}`)
    .join("\n")
    .slice(0, 2000);
}
