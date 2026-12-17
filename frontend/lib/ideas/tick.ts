/**
 * Was der tägliche Tick tun soll. Rein.
 * Hobby-Plan: Cron höchstens einmal täglich, deshalb prüft der Code den Wochentag. Montag ist Lauftag;
 * fällt er aus, holt Dienstag bis Sonntag nach. Je Woche eine Runde: ein erfolgreicher manueller Lauf zählt mit.
 */
import type { WeekRun } from "./store-types";
import type { PlanStage, RunStage } from "./types";
import { weekStartZurich, zurichParts } from "./time";

export { weekStartZurich };

export type TickAction = "start_cron_run" | "advance_run" | "advance_plan" | "idle";

export type TickState = {
  now: Date;
  activeRun: { leaseUntil: string | null } | null;
  /** Runde dieser Woche erledigt (siehe cronSettled). */
  cronRunThisWeek: boolean;
  openPlans: readonly { leaseUntil: string | null }[];
};

export function leaseExpired(leaseUntil: string | null, now: Date): boolean {
  if (!leaseUntil) return true;
  const t = Date.parse(leaseUntil);
  return !Number.isFinite(t) || t < now.getTime();
}

/** Erfolgreich: fertig ohne Hinweis. Ohne Budget, mit Budgetstopp, ohne Signale oder ohne Ideen (note gesetzt) zählt nicht. */
export function weekSucceeded(runs: readonly WeekRun[]): boolean {
  return runs.some((r) => r.status === "fertig" && r.note === null);
}

/** Cron startet nicht mehr: Woche erfolgreich, oder der eine Cron-Lauf dieser Woche existiert schon (auch mit Fehler). */
export function cronSettled(runs: readonly WeekRun[]): boolean {
  return weekSucceeded(runs) || runs.some((r) => r.kind === "cron");
}

/** Montag oder später in der Woche: Lauftag, solange die Runde dieser Woche offen ist. */
export function isRunDay(now: Date, cronRunThisWeek: boolean): boolean {
  return zurichParts(now).weekday >= 1 && !cronRunThisWeek;
}

export function nextAction(s: TickState): TickAction {
  if (s.activeRun) {
    if (leaseExpired(s.activeRun.leaseUntil, s.now)) return "advance_run";
  } else if (isRunDay(s.now, s.cronRunThisWeek)) {
    return "start_cron_run";
  }
  if (s.openPlans.some((p) => leaseExpired(p.leaseUntil, s.now))) return "advance_plan";
  return "idle";
}

/** Mindest-Restzeit, damit eine Stufe startet (inklusive Modellaufruf und Speichern). */
export const STAGE_MIN_MS: Record<Exclude<RunStage, "fertig"> | Exclude<PlanStage, "fertig" | "fehler">, number> = {
  // Websuchen bis 90 s (parallel zu den freien Quellen) + Speichern.
  sammeln: 110_000,
  vorfiltern: 40_000,
  verdichten: 150_000,
  // Erster Aufruf ≤ 120 s (RESEARCH_TIMEOUT_MS) + eine Fortsetzung ≥ 60 s (RESEARCH_MIN_CALL_MS) + Speichern.
  recherche: 190_000,
  plan: 120_000,
};

export function canStart(stage: keyof typeof STAGE_MIN_MS, deadline: number, now: number): boolean {
  return deadline - now >= STAGE_MIN_MS[stage];
}

/**
 * Lease länger als die maximale Funktionsdauer (maxDuration 300 s, Lease ab Funktionsstart gesetzt):
 * Solange die Funktion lebt, kann kein zweiter Aufruf dieselbe Stufe übernehmen.
 */
export const LEASE_MS = 310_000;
