/** Antwort der RPC hub_idea_reserve deuten und Budget-Hinweis für das UI. Rein. */
import { isMissingSchema } from "@/lib/supabase/schema-errors";

export type ReserveReason = "kein_budget" | "monatsbudget" | "migration_fehlt" | "fehler";
export type ReserveOutcome = { ok: true; callId: string } | { ok: false; reason: ReserveReason };

export function interpretReserve(data: unknown, error: { message?: string } | null): ReserveOutcome {
  if (error) return { ok: false, reason: isMissingSchema(error.message) ? "migration_fehlt" : "fehler" };
  if (!data || typeof data !== "object" || Array.isArray(data)) return { ok: false, reason: "fehler" };
  const o = data as Record<string, unknown>;
  if (o.ok === true && typeof o.call_id === "string" && o.call_id) return { ok: true, callId: o.call_id };
  if (o.reason === "kein_budget" || o.reason === "monatsbudget") return { ok: false, reason: o.reason };
  return { ok: false, reason: "fehler" };
}

export const RESERVE_MESSAGES: Record<ReserveReason, string> = {
  kein_budget: "Kein Monatsbudget gesetzt: KI-Schritte pausiert.",
  monatsbudget: "Monatsbudget erschöpft.",
  migration_fehlt: "Migration Ideen-Radar fehlt.",
  fehler: "Budget konnte nicht geprüft werden.",
};

const usd = (v: number) => v.toFixed(2);

export function budgetHint(limit: number | null, spent: number): { tone: "off" | "ok" | "warn"; text: string } {
  if (limit === null) return { tone: "off", text: RESERVE_MESSAGES.kein_budget };
  const text = `${usd(spent)} von ${usd(limit)} USD diesen Monat`;
  if (limit <= 0 || spent >= limit) return { tone: "warn", text: `${text}, Budget erschöpft` };
  return { tone: spent >= limit * 0.8 ? "warn" : "ok", text };
}
