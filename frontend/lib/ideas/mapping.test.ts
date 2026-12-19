import { test } from "node:test";
import assert from "node:assert/strict";
import { readAi, sumCosts, toCard, toDetail, type IdeaRow, type RatingRow } from "./mapping";

const ROW: IdeaRow = {
  id: "i1",
  title: "Idee",
  summary: null,
  target_group: "KMU",
  why_now: null,
  segment: "b2b",
  region: "ch",
  ai_assessment: { problem: 8, markt: 7, machbarkeit: 6, begruendung: "B" },
  status: "neu",
  round: 2,
  mentions: 3,
  routed_reason: null,
  routed_at: null,
  archive_note: "alt",
  product_id: null,
  created_at: "2026-12-14T00:00:00Z",
};
const rating = (person_key: string, round = 2, over: Partial<RatingRow> = {}): RatingRow => ({ idea_id: "i1", round, person_key, problem: 9, markt: 9, machbarkeit: 9, comment: "geheim", joker: false, ...over });

test("toCard: myRated nur für die laufende Runde", () => {
  assert.equal(toCard(ROW, [rating("jonas", 1)], 0, "jonas").myRated, false);
  assert.equal(toCard(ROW, [rating("jonas", 2)], 0, "jonas").myRated, true);
  assert.equal(toCard(ROW, [rating("jonas", 2)], 0, null).myRated, false);
  assert.equal(toCard(ROW, [], 0, null).summary, "");
});

test("toDetail: Blindheit, keine fremden Zahlen im JSON", () => {
  const d = toDetail({ row: ROW, ratings: [rating("jonas")], evidence: [], plan: null, productSlug: null, viewerKey: "livio", jokersUsed: 0, now: new Date() });
  const json = JSON.stringify(d);
  assert.ok(!json.includes("geheim"));
  assert.equal(d.ratings[0].scores, null);
  assert.equal(d.myRating, null);
  assert.equal(d.archiveNote, null, "Archivnotiz erst nach dem Routing");
});

test("toDetail: alte Runden zählen nicht, eigene Stimme vorausgefüllt", () => {
  const d = toDetail({ row: ROW, ratings: [rating("jonas", 1), rating("livio", 2, { comment: null })], evidence: [], plan: null, productSlug: null, viewerKey: "livio", jokersUsed: 1, now: new Date() });
  assert.equal(d.ratings.length, 1);
  assert.deepEqual(d.myRating, { problem: 9, markt: 9, machbarkeit: 9, comment: "", joker: false });
});

test("toDetail: Plan mit abgelaufener Lease", () => {
  const d = toDetail({
    row: { ...ROW, status: "ausarbeitung" },
    ratings: [],
    evidence: [{ source: "hn", url: "https://a.ch", title: "A", mentions: 1 }],
    plan: { stage: "recherche", plan: null, error: null, attempts: 0, lease_until: "2026-01-01T00:00:00Z", research_urls: null, updated_at: "x" },
    productSlug: null,
    viewerKey: null,
    jokersUsed: 0,
    now: new Date("2026-12-14T00:00:00Z"),
  });
  assert.equal(d.plan?.leaseExpired, true);
  assert.deepEqual(d.plan?.researchUrls, []);
  assert.equal(d.evidenceCount, 1);
});

test("readAi: unvollständig ergibt null", () => {
  assert.equal(readAi({ problem: 1 }), null);
  assert.equal(readAi(null), null);
  assert.equal(readAi([]), null);
});

test("sumCosts: Reserve zählt ohne Abrechnung", () => {
  const s = sumCosts([
    { kind: "plan", cost_usd: null, reserved_usd: "0.5" },
    { kind: "plan", cost_usd: "0.1", reserved_usd: "0.5" },
    { kind: "vorfilter", cost_usd: 0.002, reserved_usd: 0.01 },
  ]);
  assert.equal(s.total, 0.602);
  assert.equal(s.byKind.plan, 0.6);
});
