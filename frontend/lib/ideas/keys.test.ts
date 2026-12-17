import { test } from "node:test";
import assert from "node:assert/strict";
import { emptyDraft, reduceKey, type RateDraft } from "./keys";

const press = (d: RateDraft, keys: string[], inInput = false) => keys.reduce((acc, k) => reduceKey(acc, k, inInput).draft, d);

test("Ziffern 8 7 0 ergeben 8/7/10", () => {
  const d = press(emptyDraft(), ["8", "7", "0"]);
  assert.deepEqual(d.scores, { problem: 8, markt: 7, machbarkeit: 10 });
});

test("Enter bei unvollständiger Eingabe tut nichts, vollständig speichert", () => {
  const half = press(emptyDraft(), ["8", "7"]);
  assert.equal(reduceKey(half, "Enter", false).effect, "none");
  const full = press(half, ["5"]);
  assert.equal(reduceKey(full, "Enter", false).effect, "save");
});

test("Joker umschalten, Pfeile wechseln Kriterium", () => {
  const d = press(emptyDraft(), ["j"]);
  assert.equal(d.joker, true);
  assert.equal(press(d, ["j"]).joker, false);
  assert.equal(press(emptyDraft(), ["ArrowLeft"]).active, 2);
  assert.equal(press(emptyDraft(), ["ArrowRight", "Tab"]).active, 2);
});

test("Tasten im Textfeld werden ignoriert", () => {
  const d = press(emptyDraft(), ["8", "j", "Enter"], true);
  assert.deepEqual(d, emptyDraft());
  assert.equal(reduceKey(emptyDraft(), "n", true).effect, "none");
});

test("n, p, Esc und ?", () => {
  assert.equal(reduceKey(emptyDraft(), "n", false).effect, "next");
  assert.equal(reduceKey(emptyDraft(), "p", false).effect, "prev");
  const r = reduceKey(press(emptyDraft(), ["5"]), "Escape", false);
  assert.equal(r.effect, "discard");
  assert.deepEqual(r.draft, emptyDraft());
  assert.equal(reduceKey(emptyDraft(), "?", false).effect, "help");
});
