import { test } from "node:test";
import assert from "node:assert/strict";
import { adoptWithRollback, type AdoptOps } from "./adopt";

function ops(over: Partial<AdoptOps> = {}) {
  const log: string[] = [];
  const base: AdoptOps = {
    insertProduct: async () => ({ id: "p1", slug: "idee" }),
    link: async () => true,
    removeProduct: async (id) => void log.push(`remove ${id}`),
    revertStatus: async () => void log.push("revert"),
  };
  return { log, ops: { ...base, ...over } };
}

test("Übernahme: Normalfall ohne Rückbau", async () => {
  const o = ops();
  assert.deepEqual(await adoptWithRollback(o.ops), { slug: "idee" });
  assert.deepEqual(o.log, []);
});

test("Übernahme: Verknüpfung wirft oder trifft nichts, Produkt weg und Status zurück", async () => {
  for (const link of [async () => false, async () => Promise.reject(new Error("db"))]) {
    const o = ops({ link });
    assert.equal(await adoptWithRollback(o.ops), null);
    assert.deepEqual(o.log, ["remove p1", "revert"]);
  }
});

test("Übernahme: Produkt nicht angelegt, nur Status zurück", async () => {
  const o = ops({ insertProduct: async () => null });
  assert.equal(await adoptWithRollback(o.ops), null);
  assert.deepEqual(o.log, ["revert"]);
});

test("Übernahme: Löschen scheitert, Status wird trotzdem zurückgesetzt", async () => {
  const o = ops({ link: async () => false, removeProduct: async () => Promise.reject(new Error("db")) });
  assert.equal(await adoptWithRollback(o.ops), null);
  assert.deepEqual(o.log, ["revert"]);
});
