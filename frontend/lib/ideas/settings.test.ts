import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_SOURCES, toSettings, validateSettings } from "./settings";
import type { IdeaSettings } from "./types";

const CUR: IdeaSettings = {
  profileText: "",
  keywords: [],
  subreddits: [],
  seSites: ["stackoverflow"],
  sources: { ...DEFAULT_SOURCES },
  highThreshold: 8,
  lowThreshold: 4,
  autoElaborate: false,
  monthlyBudgetUsd: null,
  ideasPerRun: 10,
};
const v = (raw: unknown) => validateSettings(raw, CUR);

test("gültiges Teil-Update", () => {
  const r = v({ keywords: [" KMU ", "KMU", "Bau"], monthlyBudgetUsd: 20, highThreshold: 7.5 });
  assert.ok(r.ok);
  assert.deepEqual(r.ok && r.value.keywords, ["KMU", "Bau"]);
  assert.equal(r.ok && r.value.monthlyBudgetUsd, 20);
  assert.equal(r.ok && r.value.highThreshold, 7.5);
  assert.equal(r.ok && r.value.lowThreshold, 4);
});

test("Budget: null erlaubt, abc, negativ und über 500 abgelehnt", () => {
  assert.equal(v({ monthlyBudgetUsd: null }).ok, true);
  for (const b of ["abc", -1, 501, Number.NaN]) assert.equal(v({ monthlyBudgetUsd: b }).ok, false, String(b));
  assert.equal(v({ monthlyBudgetUsd: 0 }).ok, true);
});

test("Schwellen: tief ≥ hoch, Schritte und Bereich", () => {
  assert.equal(v({ lowThreshold: 8 }).ok, false);
  assert.equal(v({ highThreshold: 7.3 }).ok, false);
  assert.equal(v({ highThreshold: 11 }).ok, false);
  assert.equal(v({ lowThreshold: 0 }).ok, false);
  assert.equal(v({ highThreshold: "8" }).ok, false);
});

test("Listen: Keywords, Subreddits, SE-Sites", () => {
  assert.equal(v({ keywords: Array.from({ length: 16 }, (_, i) => `k${i}`) }).ok, false);
  assert.equal(v({ keywords: ["x".repeat(61)] }).ok, false);
  assert.equal(v({ keywords: "KMU" }).ok, false);
  assert.equal(v({ subreddits: ["r/startups"] }).ok, false);
  assert.equal(v({ subreddits: ["a"] }).ok, false);
  assert.equal(v({ subreddits: ["SaaS", "smallbusiness"] }).ok, true);
  assert.equal(v({ seSites: ["https://evil"] }).ok, false);
});

test("Quellen: genau fünf Booleans", () => {
  assert.equal(v({ sources: { ...DEFAULT_SOURCES, reddit: false } }).ok, true);
  assert.equal(v({ sources: { hn: true } }).ok, false);
  assert.equal(v({ sources: { ...DEFAULT_SOURCES, extra: true } }).ok, false);
  assert.equal(v({ sources: { ...DEFAULT_SOURCES, hn: "ja" } }).ok, false);
});

test("Weitere Felder", () => {
  assert.equal(v({ profileText: "x".repeat(4001) }).ok, false);
  assert.equal(v({ autoElaborate: "true" }).ok, false);
  assert.equal(v({ ideasPerRun: 21 }).ok, false);
  assert.equal(v({ ideasPerRun: 2.5 }).ok, false);
  assert.equal(v(null).ok, false);
});

test("toSettings: numeric als Text aus Postgres", () => {
  const s = toSettings({
    profile_text: null,
    keywords: null,
    subreddits: ["a1"],
    se_sites: null,
    sources: { hn: false, foo: 1 },
    high_threshold: "8.0",
    low_threshold: "4.0",
    auto_elaborate: false,
    monthly_budget_usd: "20.00",
    ideas_per_run: 10,
  });
  assert.equal(s.highThreshold, 8);
  assert.equal(s.monthlyBudgetUsd, 20);
  assert.equal(s.sources.hn, false);
  assert.equal(s.sources.reddit, true);
});
