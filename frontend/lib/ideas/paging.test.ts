import { test } from "node:test";
import assert from "node:assert/strict";
import { chunkForIn, fetchAllRows, PAGE_SIZE } from "./paging";

test("Paginierung: liest über die Grenze von 1000 Zeilen hinaus", async () => {
  const all = Array.from({ length: 2 * PAGE_SIZE + 5 }, (_, i) => i);
  const rows = await fetchAllRows<number>(async (from, to) => ({ data: all.slice(from, to + 1), error: null }));
  assert.deepEqual(rows, all);
});

test("Paginierung: Fehler einer Seite wirft statt zu kappen", async () => {
  await assert.rejects(fetchAllRows<number>(async (from) => (from === 0 ? { data: Array.from({ length: PAGE_SIZE }, () => 1), error: null } : { data: null, error: { message: "kaputt" } })), /kaputt/);
});

test("chunkForIn: Blöcke nach kodierter Länge, nichts verloren, Reihenfolge bleibt", () => {
  const values = Array.from({ length: 200 }, (_, i) => `https://bau.ch/${i}?q=ä,(${"x".repeat(i)})`);
  const parts = chunkForIn(values);
  assert.deepEqual(parts.flat(), values);
  assert.ok(parts.length > 1);
  for (const p of parts) assert.ok(new URLSearchParams({ v: p.map((v) => `"${v}"`).join(",") }).toString().length <= 4_010);
});

test("chunkForIn: leer ergibt keinen Block, ein zu langer Wert steht allein", () => {
  assert.deepEqual(chunkForIn([]), []);
  const long = "y".repeat(50);
  assert.deepEqual(chunkForIn(["a", long, "b"], 40), [["a"], [long], ["b"]]);
});
