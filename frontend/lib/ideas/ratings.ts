/** Eingabe und Sichtbarkeit der blinden Bewertung. Rein. */
import { cleanText, type Result } from "@/lib/products/validate";
import type { IdeaStatus, RatingScores, RatingView } from "./types";

export const MAX_JOKERS_PER_MONTH = 2;

export type RatingInput = RatingScores & { comment: string | null; joker: boolean };

const CRITERIA = ["problem", "markt", "machbarkeit"] as const;

export function validateRating(raw: unknown): Result<RatingInput> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { ok: false, error: "Ungültige Bewertung." };
  const o = raw as Record<string, unknown>;
  const scores: Partial<RatingScores> = {};
  for (const k of CRITERIA) {
    const v = o[k];
    if (typeof v !== "number" || !Number.isInteger(v) || v < 1 || v > 10) {
      return { ok: false, error: `Note «${k}» muss eine ganze Zahl von 1 bis 10 sein.` };
    }
    scores[k] = v;
  }
  const c = cleanText(o.comment, 1000);
  if (!c.ok) return c;
  if (o.joker !== undefined && typeof o.joker !== "boolean") return { ok: false, error: "Joker muss ja oder nein sein." };
  return {
    ok: true,
    value: { problem: scores.problem as number, markt: scores.markt as number, machbarkeit: scores.machbarkeit as number, comment: c.value, joker: o.joker === true },
  };
}

/**
 * Höchstens zwei Joker je Person und Monat. `usedThisMonth` zählt Joker auf ANDEREN Ideen.
 * War der Joker auf dieser Idee schon gesetzt, zählt eine Änderung nicht doppelt.
 */
export function jokerAllowed(usedThisMonth: number, wantsJoker: boolean, hadJokerBefore: boolean): boolean {
  if (!wantsJoker || hadJokerBefore) return true;
  return usedThisMonth < MAX_JOKERS_PER_MONTH;
}

export type StoredRating = RatingScores & {
  personKey: string;
  label: string;
  comment: string | null;
  joker: boolean;
};

/**
 * Blind: Fremde Noten sieht nur, wer in dieser Runde selbst gestimmt hat, oder alle, sobald die Idee
 * geroutet ist (Status nicht mehr «neu»). Sonst nur, dass gestimmt wurde.
 */
export function visibleRatings(all: readonly StoredRating[], viewerKey: string | null, ideaStatus: IdeaStatus): RatingView[] {
  const routed = ideaStatus !== "neu";
  const viewerVoted = viewerKey !== null && all.some((r) => r.personKey === viewerKey);
  return all.map((r) => {
    const mine = viewerKey !== null && r.personKey === viewerKey;
    const open = mine || routed || viewerVoted;
    return {
      personKey: r.personKey,
      label: r.label,
      rated: true,
      scores: open ? { problem: r.problem, markt: r.markt, machbarkeit: r.machbarkeit } : null,
      comment: open ? r.comment : null,
      joker: open ? r.joker : null,
      mine,
    };
  });
}
