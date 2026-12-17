import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { extractSearchResults, parseJsonText, parsePlan, parsePrefilter, parseSynth } from "./parse";

const fixture = (name: string) => JSON.parse(readFileSync(new URL(`../__fixtures__/ideas/${name}`, import.meta.url), "utf8")) as unknown[];

const idea = (over: Record<string, unknown> = {}) => ({
  title: "KI-Buchhaltung",
  summary: "S",
  target_group: "KMU",
  segment: "b2b",
  region: "ch",
  why_now: "E-Rechnung",
  signal_ids: ["s1"],
  existing_ref: null,
  ai: { problem: 8, markt: 7, machbarkeit: 6, begruendung: "weil" },
  ...over,
});
const IDS = new Set(["s1", "s2"]);
const REFS = new Set(["e1"]);

test("parseSynth: halluzinierte ID fällt weg, Idee ohne Belege auch", () => {
  const r = parseSynth({ ideas: [idea({ signal_ids: ["s1", "s999"] }), idea({ title: "Ohne", signal_ids: ["s999"] })] }, IDS, REFS, 10);
  assert.ok(r.ok);
  assert.equal(r.ok && r.value.length, 1);
  assert.deepEqual(r.ok && r.value[0].signalIds, ["s1"]);
});

test("parseSynth: unbekannte existing_ref ergibt neue Idee", () => {
  const r = parseSynth({ ideas: [idea({ existing_ref: "e77" }), idea({ existing_ref: "e1" })] }, IDS, REFS, 10);
  assert.ok(r.ok);
  assert.equal(r.ok && r.value[0].existingRef, null);
  assert.equal(r.ok && r.value[1].existingRef, "e1");
});

test("parseSynth: 12 Ideen auf 10 gekürzt, Noten begrenzt, Titel gekürzt", () => {
  const many = Array.from({ length: 12 }, (_, i) => idea({ title: `I${i}`, ai: { problem: 14, markt: 0, machbarkeit: 7.6, begruendung: "" } }));
  const r = parseSynth({ ideas: [...many] }, IDS, REFS, 10);
  assert.ok(r.ok);
  assert.equal(r.ok && r.value.length, 10);
  assert.deepEqual(r.ok && [r.value[0].ai.problem, r.value[0].ai.markt, r.value[0].ai.machbarkeit], [10, 1, 8]);
  const long = parseSynth({ ideas: [idea({ title: "x".repeat(300) })] }, IDS, REFS, 10);
  assert.equal(long.ok && long.value[0].title.length, 120);
});

test("parseSynth: kaputtes Format ergibt Fehler mit Meldung", () => {
  const r = parseSynth({ foo: 1 }, IDS, REFS, 10);
  assert.equal(r.ok, false);
  assert.match(!r.ok ? r.error : "", /Format/);
  const j = parseJsonText("{kaputt");
  assert.equal(j.ok, false);
  const bad = parseSynth({ ideas: [{ title: 3 }, idea()] }, IDS, REFS, 10);
  assert.equal(bad.ok && bad.value.length, 1, "einzelne kaputte Idee wird übersprungen");
});

test("parsePrefilter: nur bekannte IDs", () => {
  const r = parsePrefilter({ keep: [{ id: "s1", reason: "gut" }, { id: "s9", reason: "x" }] }, IDS);
  assert.ok(r.ok);
  assert.deepEqual(r.ok && Array.from(r.value.keys()), ["s1"]);
  assert.equal(parsePrefilter({ keep: "x" }, IDS).ok, false);
});

const plan = (konkurrenz: unknown[]) => ({
  problem: "P",
  zielgruppe: "Z",
  loesung: "L",
  features: ["F"],
  konkurrenz,
  monetarisierung: "M",
  groesstes_risiko: "R",
  naechster_schritt: "N",
});

test("parsePlan: fremde URL unbestätigt, javascript verworfen, bekannte bestätigt", () => {
  const r = parsePlan(
    plan([
      { name: "A", url: "https://anbieter-a.ch/preise?utm_source=q", beschreibung: "" },
      { name: "B", url: "https://erfunden.ch", beschreibung: "" },
      { name: "C", url: "javascript:alert(1)", beschreibung: "" },
      { name: "D", url: null, beschreibung: "" },
    ]),
    ["https://anbieter-a.ch/preise"],
  );
  assert.ok(r.ok);
  const k = r.ok ? r.value.konkurrenz : [];
  assert.equal(k[0].url, "https://anbieter-a.ch/preise?utm_source=q");
  assert.equal(k[0].unbestaetigt, false);
  assert.deepEqual([k[1].url, k[1].unbestaetigt], [null, true]);
  assert.deepEqual([k[2].url, k[2].unbestaetigt], [null, true]);
  assert.deepEqual([k[3].url, k[3].unbestaetigt], [null, true]);
  assert.equal(parsePlan({ konkurrenz: [] }, []).ok, false);
});

test("parsePlan: Onepager kappt auf 5 Features und 5 Konkurrenten", () => {
  const many = Array.from({ length: 8 }, (_, i) => ({ name: `K${i}`, url: null, beschreibung: "" }));
  const r = parsePlan({ ...plan(many), features: ["1", "2", "3", "4", "5", "6", "7"] }, []);
  assert.ok(r.ok);
  assert.equal(r.ok && r.value.features.length, 5);
  assert.equal(r.ok && r.value.konkurrenz.length, 5);
});

test("Suchergebnisse: Basis-Form mit Zitaten", () => {
  const hits = extractSearchResults(fixture("search-basic.json"));
  assert.equal(hits.length, 2);
  assert.equal(hits[0].title, "E-Rechnung für KMU");
  assert.equal(hits[0].snippet, "Jedes zweite KMU kämpft mit der E-Rechnung.");
  assert.equal(hits[1].url, "https://news.example.com/artikel");
  assert.equal(hits[1].title, "news.example.com");
  assert.ok(!hits.some((h) => h.url.startsWith("javascript")));
});

test("Suchergebnisse: URLs aus code_execution-stdout zählen nicht als bestätigt", () => {
  assert.deepEqual(extractSearchResults(fixture("search-dynamic-code.json")), []);
});

test("Suchergebnisse: bash-stdout und web_fetch zählen nicht als bestätigt", () => {
  assert.deepEqual(extractSearchResults(fixture("search-dynamic-bash.json")), []);
});

test("Suchergebnisse: Fehlerobjekte und Unsinn werden übersprungen", () => {
  assert.deepEqual(extractSearchResults(fixture("search-error.json")), []);
});

test("Suchergebnisse: Plan-Prüfung, URL nur aus stdout bleibt unbestätigt", () => {
  const urls = extractSearchResults(fixture("search-dynamic-code.json")).map((h) => h.url);
  const r = parsePlan(plan([{ name: "C", url: "https://anbieter-c.de/produkt", beschreibung: "" }]), urls);
  assert.equal(r.ok && r.value.konkurrenz[0].unbestaetigt, true);
});
