/**
 * Wer Ideen bewertet: Person statt Konto. Sicherheitsrelevant wie ADMIN_EMAILS, deshalb Code statt UI.
 * Eine Person mit mehreren Konten hat eine einzige Stimme (unique idea_id, round, person_key).
 */
import { ADMIN_EMAILS } from "@/lib/admin-emails";
import type { PersonKey } from "./types";

export type Rater = { key: PersonKey; label: string; emails: readonly string[] };

export const IDEA_RATERS: readonly Rater[] = [
  { key: "jonas", label: "Jonas", emails: ["jonasjud87@gmail.com", "jonas.jud@tracebuild.ch"] },
  {
    key: "livio",
    label: "Livio",
    // liviocyrill.thomamanser@gmail.com: Annahme, dass dieses Konto Livio gehört (Entscheid Jonas).
    emails: ["livio.thoma07@gmail.com", "liviocyrill.thomamanser@gmail.com", "livio.thoma@tracebuild.ch"],
  },
];
// Bewusst ohne Stimme: tracebuild.info@gmail.com (bleibt Admin) und info@tracebuild.ch (nur lesen).

export const REQUIRED_KEYS: readonly PersonKey[] = IDEA_RATERS.map((r) => r.key);

const norm = (email: string) => email.trim().toLowerCase();

export function raterFor(email: string | null | undefined): { key: PersonKey; label: string } | null {
  const e = norm(email ?? "");
  if (!e) return null;
  const r = IDEA_RATERS.find((x) => x.emails.includes(e));
  return r ? { key: r.key, label: r.label } : null;
}

export function canRate(email: string | null | undefined): boolean {
  return raterFor(email) !== null;
}

export function raterLabel(key: string): string {
  return IDEA_RATERS.find((r) => r.key === key)?.label ?? key;
}

export type IdeaAction = "read" | "rate" | "admin";

/** Portalzugriff prüft requirePortal separat. Hier nur die Rolle innerhalb des Radars. */
export function authorizeIdeaAction(email: string | null | undefined, action: IdeaAction): boolean {
  if (action === "read") return true;
  if (action === "rate") return canRate(email);
  return ADMIN_EMAILS.has(norm(email ?? ""));
}
