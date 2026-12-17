import { test } from "node:test";
import assert from "node:assert/strict";
import { planMerge, type ExistingIdea } from "./merge";
import type { ParsedIdea } from "./parse";

const p = (title: string, signalIds = ["s1"], existingRef: string | null = null): ParsedIdea => ({
  title,
  summary: "",
  targetGroup: "",
  whyNow: "",
  segment: null,
  region: null,
  signalIds,
  existingRef,
  ai: { problem: 5, markt: 5, machbarkeit: 5, begruendung: "" },
});
const e = (id: string, title: string, status: ExistingIdea["status"]): ExistingIdea => ({ id, ref: `e${id}`, title, status });

test("Backlog-Treffer über existing_ref wird wiederbelebt", () => {
  const m = planMerge([p("ganz anders", ["s1"], "e1")], [e("1", "Drohnen-Inspektion", "backlog")], 10);
  assert.equal(m.revive.length, 1);
  assert.equal(m.revive[0].id, "1");
  assert.equal(m.create.length, 0);
});

test("Jaccard-Treffer auf archivierte Idee: nur Belege, nie wiederbelebt", () => {
  const m = planMerge([p("Buchhaltung mit KI für KMU")], [e("2", "KI-Buchhaltung für KMU", "archiviert")], 10);
  assert.deepEqual(m.attach.map((a) => a.id), ["2"]);
  assert.equal(m.revive.length, 0);
});

test("andere Status: nur Belege", () => {
  for (const s of ["neu", "bereit_zur_ausarbeitung", "ausarbeitung", "plan_fertig", "uebernommen"] as const) {
    const m = planMerge([p("X", ["s1"], "e3")], [e("3", "X", s)], 10);
    assert.equal(m.attach.length, 1, s);
    assert.equal(m.revive.length + m.create.length, 0, s);
  }
});

test("zwei neue Duplikate werden zusammengeführt", () => {
  const m = planMerge([p("KI-Buchhaltung für KMU", ["s1"]), p("Buchhaltung mit KI für KMU", ["s2"])], [], 10);
  assert.equal(m.create.length, 1);
  assert.deepEqual(m.create[0].signalIds, ["s1", "s2"]);
});

test("n-Grenze zählt wiederbelebte mit, Belege nicht", () => {
  const m = planMerge(
    [p("Alt", ["s1"], "e1"), p("Archiv", ["s1"], "e2"), p("Neu Eins"), p("Neu Zwei"), p("Neu Drei")],
    [e("1", "Alt", "backlog"), e("2", "Archiv", "archiviert")],
    3,
  );
  assert.equal(m.revive.length, 1);
  assert.equal(m.attach.length, 1);
  assert.deepEqual(m.create.map((c) => c.title), ["Neu Eins", "Neu Zwei"]);
});

test("zweiter Treffer auf dieselbe Backlog-Idee hängt nur Belege an", () => {
  const m = planMerge([p("A", ["s1"], "e1"), p("B", ["s2"], "e1")], [e("1", "A", "backlog")], 10);
  assert.equal(m.revive.length, 1);
  assert.equal(m.attach.length, 1);
});
