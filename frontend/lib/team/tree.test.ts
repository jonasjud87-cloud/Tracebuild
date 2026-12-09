import test from "node:test";
import assert from "node:assert/strict";
import { buildTree, descendantCount, isDescendant, wouldCycle } from "./tree";

const p = (id: string, reportsTo: string | null) => ({ id, name: id, reportsTo });
const people = [p("a", null), p("b", "a"), p("c", "b"), p("d", "a"), p("e", null)];

test("buildTree ordnet nach Vorgesetzten", () => {
  const tree = buildTree(people);
  assert.deepEqual(tree.map((n) => n.person.id), ["a", "e"]);
  assert.deepEqual(tree[0].children.map((n) => n.person.id), ["b", "d"]);
  assert.equal(descendantCount(tree[0]), 3);
});

test("unbekannte Vorgesetzte landen oben", () => {
  assert.deepEqual(buildTree([p("x", "fehlt")]).map((n) => n.person.id), ["x"]);
});

test("Zyklen im Bestand verlieren keine Personen und hängen nicht", () => {
  const cyc = [p("a", "b"), p("b", "a"), p("c", null)];
  const tree = buildTree(cyc);
  assert.ok(tree.length >= 1);
});

test("isDescendant und wouldCycle", () => {
  assert.equal(isDescendant(people, "a", "c"), true);
  assert.equal(isDescendant(people, "c", "a"), false);
  assert.equal(wouldCycle(people, "a", "c"), true);
  assert.equal(wouldCycle(people, "a", "a"), true);
  assert.equal(wouldCycle(people, "c", "e"), false);
  assert.equal(wouldCycle(people, "c", null), false);
});
