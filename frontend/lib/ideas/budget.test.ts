import { test } from "node:test";
import assert from "node:assert/strict";
import { budgetHint, interpretReserve } from "./budget";

test("interpretReserve: ok mit call_id", () => {
  assert.deepEqual(interpretReserve({ ok: true, call_id: "c1" }, null), { ok: true, callId: "c1" });
});

test("interpretReserve: Ablehnungen", () => {
  assert.deepEqual(interpretReserve({ ok: false, reason: "kein_budget" }, null), { ok: false, reason: "kein_budget" });
  assert.deepEqual(interpretReserve({ ok: false, reason: "monatsbudget", spent: 3 }, null), { ok: false, reason: "monatsbudget" });
});

test("interpretReserve: fehlende Funktion ergibt migration_fehlt", () => {
  assert.deepEqual(interpretReserve(null, { message: "function public.hub_idea_reserve does not exist" }), { ok: false, reason: "migration_fehlt" });
  assert.deepEqual(interpretReserve(null, { message: "timeout" }), { ok: false, reason: "fehler" });
});

test("interpretReserve: kaputte Antworten sind nie ok", () => {
  for (const d of [null, "x", [], { ok: true }, { ok: true, call_id: "" }, { ok: "true", call_id: "c" }, { reason: "anders" }]) {
    assert.equal(interpretReserve(d, null).ok, false, JSON.stringify(d));
  }
});

test("budgetHint: null, 0, knapp darunter und darüber", () => {
  assert.equal(budgetHint(null, 0).tone, "off");
  assert.match(budgetHint(null, 0).text, /KI-Schritte pausiert/);
  assert.equal(budgetHint(0, 0).tone, "warn");
  assert.equal(budgetHint(20, 5).tone, "ok");
  assert.equal(budgetHint(20, 5).text, "5.00 von 20.00 USD diesen Monat");
  assert.equal(budgetHint(20, 19.99).tone, "warn");
  assert.match(budgetHint(20, 20.5).text, /erschöpft/);
});
