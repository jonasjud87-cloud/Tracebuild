import { test } from "node:test";
import assert from "node:assert/strict";
import { jokerAllowed, validateRating, visibleRatings, type StoredRating } from "./ratings";
import { monthStartZurich, weekStartZurich, zurichMidnight } from "./time";

const ok = { problem: 7, markt: 8, machbarkeit: 10, comment: "gut", joker: false };

test("validateRating: gültige Eingabe", () => {
  const r = validateRating(ok);
  assert.ok(r.ok);
  assert.deepEqual(r.ok && r.value, ok);
  const noComment = validateRating({ problem: 1, markt: 1, machbarkeit: 1 });
  assert.ok(noComment.ok && noComment.value.comment === null && noComment.value.joker === false);
});

test("validateRating: ungültige Noten", () => {
  for (const v of [0, 11, 7.5, "7", null]) assert.equal(validateRating({ ...ok, markt: v }).ok, false, String(v));
  const { problem: _p, ...missing } = ok;
  assert.equal(validateRating(missing).ok, false);
  assert.equal(validateRating(null).ok, false);
  assert.equal(validateRating([1, 2, 3]).ok, false);
});

test("validateRating: Kommentar zu lang, Joker kein Boolean", () => {
  assert.equal(validateRating({ ...ok, comment: "x".repeat(1001) }).ok, false);
  assert.equal(validateRating({ ...ok, comment: "x".repeat(1000) }).ok, true);
  assert.equal(validateRating({ ...ok, joker: "ja" }).ok, false);
});

test("jokerAllowed: höchstens zwei je Monat", () => {
  assert.equal(jokerAllowed(0, true, false), true);
  assert.equal(jokerAllowed(1, true, false), true);
  assert.equal(jokerAllowed(2, true, false), false);
  assert.equal(jokerAllowed(2, true, true), true, "schon gesetzt zählt nicht doppelt");
  assert.equal(jokerAllowed(5, false, false), true);
});

test("monthStartZurich: 31.12. 23:30 UTC ist schon Januar in Zürich", () => {
  const start = monthStartZurich(new Date("2026-12-31T23:30:00Z"));
  assert.equal(start.toISOString(), "2026-12-31T23:00:00.000Z");
  assert.equal(monthStartZurich(new Date("2026-12-31T22:30:00Z")).toISOString(), "2026-11-30T23:00:00.000Z");
  // Sommerzeit: 1. Juli 00:00 Zürich = 30. Juni 22:00 UTC.
  assert.equal(monthStartZurich(new Date("2026-07-15T10:00:00Z")).toISOString(), "2026-06-30T22:00:00.000Z");
  assert.equal(zurichMidnight(2026, 3, 29).toISOString(), "2026-03-28T23:00:00.000Z");
  assert.equal(weekStartZurich(new Date("2026-12-14T10:00:00Z")), "2026-12-14");
  assert.equal(weekStartZurich(new Date("2026-12-20T22:59:00Z")), "2026-12-14");
  assert.equal(weekStartZurich(new Date("2026-12-20T23:01:00Z")), "2026-12-21");
});

const J: StoredRating = { personKey: "jonas", label: "Jonas", problem: 8, markt: 7, machbarkeit: 6, comment: "J", joker: true };
const L: StoredRating = { personKey: "livio", label: "Livio", problem: 3, markt: 4, machbarkeit: 5, comment: "L", joker: false };

test("visibleRatings: ohne eigene Stimme keine fremden Zahlen", () => {
  const v = visibleRatings([J], "livio", "neu");
  assert.equal(v.length, 1);
  assert.equal(v[0].scores, null);
  assert.equal(v[0].comment, null);
  assert.equal(v[0].joker, null);
  assert.equal(v[0].rated, true);
  assert.ok(!JSON.stringify(v).includes('"problem"'));
});

test("visibleRatings: nach eigener Stimme sichtbar", () => {
  const v = visibleRatings([J, L], "livio", "neu");
  assert.deepEqual(v[0].scores, { problem: 8, markt: 7, machbarkeit: 6 });
  assert.equal(v[1].mine, true);
});

test("visibleRatings: Nicht-Bewerter erst nach dem Routing", () => {
  assert.equal(visibleRatings([J, L], null, "neu").every((r) => r.scores === null), true);
  assert.equal(visibleRatings([J, L], null, "backlog").every((r) => r.scores !== null), true);
});

test("visibleRatings: eigene Stimme immer sichtbar", () => {
  const v = visibleRatings([J], "jonas", "neu");
  assert.equal(v[0].scores?.problem, 8);
});
