/** Tastatur-Reducer für «Zu bewerten». Rein. */

export const CRITERIA = ["problem", "markt", "machbarkeit"] as const;
export type Criterion = (typeof CRITERIA)[number];

export type RateDraft = {
  scores: Record<Criterion, number | null>;
  active: number;
  joker: boolean;
};

export type KeyEffect = "none" | "save" | "next" | "prev" | "discard" | "help";
export type KeyResult = { draft: RateDraft; effect: KeyEffect };

export function emptyDraft(): RateDraft {
  return { scores: { problem: null, markt: null, machbarkeit: null }, active: 0, joker: false };
}

export function isComplete(d: RateDraft): boolean {
  return CRITERIA.every((c) => d.scores[c] !== null);
}

/** `inInput`: Fokus in Textfeld, dann gehören alle Tasten dem Feld. */
export function reduceKey(d: RateDraft, key: string, inInput: boolean): KeyResult {
  const none = { draft: d, effect: "none" as const };
  if (inInput) return none;
  if (/^[0-9]$/.test(key)) {
    const value = key === "0" ? 10 : Number(key);
    const c = CRITERIA[d.active];
    return { draft: { ...d, scores: { ...d.scores, [c]: value }, active: Math.min(CRITERIA.length - 1, d.active + 1) }, effect: "none" };
  }
  switch (key) {
    case "ArrowRight":
    case "Tab":
      return { draft: { ...d, active: (d.active + 1) % CRITERIA.length }, effect: "none" };
    case "ArrowLeft":
      return { draft: { ...d, active: (d.active + CRITERIA.length - 1) % CRITERIA.length }, effect: "none" };
    case "j":
    case "J":
      return { draft: { ...d, joker: !d.joker }, effect: "none" };
    case "Enter":
      return isComplete(d) ? { draft: d, effect: "save" } : none;
    case "n":
      return { draft: d, effect: "next" };
    case "p":
      return { draft: d, effect: "prev" };
    case "Escape":
      return { draft: emptyDraft(), effect: "discard" };
    case "?":
      return { draft: d, effect: "help" };
    default:
      return none;
  }
}
