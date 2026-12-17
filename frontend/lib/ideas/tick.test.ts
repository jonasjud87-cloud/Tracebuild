import { test } from "node:test";
import assert from "node:assert/strict";
import { RESEARCH_MIN_CALL_MS, RESEARCH_TIMEOUT_MS } from "./elaborate";
import type { WeekRun } from "./store-types";
import { canStart, cronSettled, LEASE_MS, leaseExpired, nextAction, STAGE_MIN_MS, weekStartZurich, weekSucceeded } from "./tick";

const base = { activeRun: null, cronRunThisWeek: false, openPlans: [] };

test("Montag 04:30 UTC ohne Lauf: start", () => {
  assert.equal(nextAction({ ...base, now: new Date("2026-12-14T04:30:00Z") }), "start_cron_run");
});

test("Cron-Lauf dieser Woche: kein Doppellauf", () => {
  assert.equal(nextAction({ ...base, now: new Date("2026-12-14T04:30:00Z"), cronRunThisWeek: true }), "idle");
});

test("Mittwoch ohne Lauf dieser Woche: nachholen", () => {
  assert.equal(nextAction({ ...base, now: new Date("2026-12-16T04:30:00Z") }), "start_cron_run");
});

test("aktiver Lauf: abgelaufene Lease fortsetzen, gehaltene nicht", () => {
  const now = new Date("2026-12-15T04:30:00Z");
  assert.equal(nextAction({ ...base, now, activeRun: { leaseUntil: "2026-12-15T04:00:00Z" } }), "advance_run");
  assert.equal(nextAction({ ...base, now, activeRun: { leaseUntil: null } }), "advance_run");
  assert.equal(nextAction({ ...base, now, cronRunThisWeek: true, activeRun: { leaseUntil: "2026-12-15T05:00:00Z" } }), "idle");
});

test("offene Ausarbeitung mit abgelaufener Lease", () => {
  const now = new Date("2026-12-15T04:30:00Z");
  assert.equal(nextAction({ ...base, now, cronRunThisWeek: true, openPlans: [{ leaseUntil: null }] }), "advance_plan");
  assert.equal(nextAction({ ...base, now, cronRunThisWeek: true, openPlans: [{ leaseUntil: "2026-12-15T05:00:00Z" }] }), "idle");
});

test("Restzeit 100 s: verdichten startet nicht, vorfiltern schon", () => {
  assert.equal(canStart("verdichten", 100_000, 0), false);
  assert.equal(canStart("vorfiltern", 100_000, 0), true);
  assert.equal(canStart("recherche", 189_999, 0), false);
  assert.ok(STAGE_MIN_MS.recherche >= RESEARCH_TIMEOUT_MS + RESEARCH_MIN_CALL_MS, "Platz für eine Fortsetzung");
  assert.ok(LEASE_MS > 300_000, "Lease überdauert maxDuration");
});

test("Sommerzeit-Wechsel: Wochenstart Zürich", () => {
  // Sonntag 29.3.2026 02:00 → 03:00. Montag 30.3. 00:30 Zürich = 29.3. 22:30 UTC.
  assert.equal(weekStartZurich(new Date("2026-03-29T22:30:00Z")), "2026-03-30");
  assert.equal(weekStartZurich(new Date("2026-03-29T21:30:00Z")), "2026-03-23");
  // Winterzeit: Montag 26.10. 00:30 Zürich = 25.10. 23:30 UTC.
  assert.equal(weekStartZurich(new Date("2026-10-25T23:30:00Z")), "2026-10-26");
});

test("leaseExpired: kaputtes Datum gilt als abgelaufen", () => {
  assert.equal(leaseExpired("kaputt", new Date()), true);
});

test("Wochenrunde: erfolgreicher manueller Lauf zählt, Hinweis oder Fehler nicht", () => {
  const run = (kind: WeekRun["kind"], status: WeekRun["status"], note: string | null = null): WeekRun => ({ kind, status, note });
  assert.equal(cronSettled([run("manuell", "fertig")]), true);
  assert.equal(weekSucceeded([run("manuell", "fertig", "ohne_ki_kein_budget")]), false);
  assert.equal(weekSucceeded([run("cron", "fertig", "keine_ideen")]), false);
  assert.equal(weekSucceeded([run("cron", "fehler")]), false);
  assert.equal(cronSettled([run("manuell", "fehler"), run("manuell", "fertig", "budget_monatsbudget")]), false);
  assert.equal(cronSettled([run("cron", "fehler")]), true, "höchstens ein Cron-Lauf je Woche");
  assert.equal(cronSettled([]), false);
});
