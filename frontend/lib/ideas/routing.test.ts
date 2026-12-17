import { test } from "node:test";
import assert from "node:assert/strict";
import { archiveNote, decideRoute, type RoutingRating } from "./routing";

const KEYS = ["jonas", "livio"];
const OPTS = { high: 8, low: 4, autoElaborate: false };
const r = (personKey: string, p: number, m: number, f: number, joker = false, comment: string | null = null): RoutingRating => ({
  personKey,
  problem: p,
  markt: m,
  machbarkeit: f,
  joker,
  comment,
});

test("nur eine Stimme: unvollständig", () => {
  assert.deepEqual(decideRoute([r("jonas", 9, 9, 9)], KEYS, OPTS), { complete: false });
});

test("fremde Person zählt nicht", () => {
  assert.deepEqual(decideRoute([r("jonas", 9, 9, 9), r("fremd", 9, 9, 9)], KEYS, OPTS), { complete: false });
});

test("Mittel genau 8.0: hoch", () => {
  assert.deepEqual(decideRoute([r("jonas", 8, 8, 8), r("livio", 8, 8, 8)], KEYS, OPTS), {
    complete: true,
    reason: "hoch",
    status: "bereit_zur_ausarbeitung",
  });
});

test("Mittel über beide Personen: 10 und 6 ergibt hoch", () => {
  const d = decideRoute([r("jonas", 10, 10, 10), r("livio", 6, 6, 6)], KEYS, OPTS);
  assert.equal(d.complete && d.reason, "hoch");
});

test("Mittel 7.83: backlog", () => {
  const d = decideRoute([r("jonas", 8, 8, 8), r("livio", 8, 8, 7)], KEYS, OPTS);
  assert.equal(d.complete && d.status, "backlog");
  assert.equal(d.complete && d.reason, "mittel");
});

test("beide genau 4: archiviert", () => {
  const d = decideRoute([r("jonas", 4, 4, 4), r("livio", 3, 4, 5)], KEYS, OPTS);
  assert.deepEqual(d, { complete: true, reason: "tief", status: "archiviert" });
});

test("eine Person 4, andere 4.33: backlog", () => {
  const d = decideRoute([r("jonas", 4, 4, 4), r("livio", 4, 4, 5)], KEYS, OPTS);
  assert.equal(d.complete && d.status, "backlog");
});

test("Joker schlägt tiefe Noten", () => {
  const d = decideRoute([r("jonas", 1, 1, 1, true), r("livio", 2, 2, 2)], KEYS, OPTS);
  assert.deepEqual(d, { complete: true, reason: "joker", status: "bereit_zur_ausarbeitung" });
});

test("autoElaborate: direkt in Ausarbeitung", () => {
  const d = decideRoute([r("jonas", 9, 9, 9), r("livio", 9, 9, 9)], KEYS, { ...OPTS, autoElaborate: true });
  assert.equal(d.complete && d.status, "ausarbeitung");
});

test("Schwellen 7.5 und 3.5 mit Grenzwerten", () => {
  const o = { high: 7.5, low: 3.5, autoElaborate: false };
  // 45 / 6 = 7.5
  const hi = decideRoute([r("jonas", 8, 8, 7), r("livio", 7, 7, 8)], KEYS, o);
  assert.equal(hi.complete && hi.reason, "hoch");
  const justBelow = decideRoute([r("jonas", 8, 8, 7), r("livio", 7, 7, 7)], KEYS, o);
  assert.equal(justBelow.complete && justBelow.reason, "mittel");
  // 3.5 × 3 = 10.5: Summe 10 ist tief, 11 nicht.
  const low = decideRoute([r("jonas", 4, 3, 3), r("livio", 3, 3, 4)], KEYS, o);
  assert.equal(low.complete && low.reason, "tief");
  const notLow = decideRoute([r("jonas", 4, 4, 3), r("livio", 3, 3, 4)], KEYS, o);
  assert.equal(notLow.complete && notLow.reason, "mittel");
});

test("Noten ausserhalb 1-10 werfen", () => {
  assert.throws(() => decideRoute([r("jonas", 0, 5, 5), r("livio", 5, 5, 5)], KEYS, OPTS));
  assert.throws(() => decideRoute([r("jonas", 11, 5, 5), r("livio", 5, 5, 5)], KEYS, OPTS));
  assert.throws(() => decideRoute([r("jonas", 5.5, 5, 5), r("livio", 5, 5, 5)], KEYS, OPTS));
});

test("archiveNote: mit Namen, gekürzt, leere Kommentare weg", () => {
  const note = archiveNote([
    { ...r("jonas", 1, 1, 1, false, "zu klein"), label: "Jonas" },
    r("livio", 1, 1, 1, false, "  "),
  ]);
  assert.equal(note, "Jonas: zu klein");
  assert.equal(archiveNote([r("jonas", 1, 1, 1, false, "x".repeat(3000))]).length, 2000);
});
