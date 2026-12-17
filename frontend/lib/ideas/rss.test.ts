import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseRss } from "./rss";

const xml = readFileSync(new URL("../__fixtures__/ideas/gnews.xml", import.meta.url), "utf8");

test("parseRss: Google-News-Feed", () => {
  const items = parseRss(xml);
  assert.equal(items.length, 2, "Item ohne Link übersprungen");
  assert.equal(items[0].title, "KMU kämpfen mit der E-Rechnung & Buchhaltung - Testzeitung");
  assert.equal(items[0].link, "https://news.google.com/rss/articles/ABC123?oc=5");
  assert.equal(items[0].pubDate, "Mon, 07 Dec 2026 08:00:00 GMT");
  assert.equal(items[0].description, "KMU kämpfen mit der E-Rechnung Testzeitung");
});

test("parseRss: CDATA, Entities und Skript entfernt", () => {
  const items = parseRss(xml);
  assert.equal(items[1].title, "Baubranche: Digitale Baueingabe kommt nur langsam voran");
  assert.equal(items[1].description, "Gemeinden – Kantone & Planer");
  assert.ok(!items[1].description.includes("alert"));
  assert.ok(!items[1].description.includes("<"));
});

test("parseRss: kaputtes XML und Leeres ergeben []", () => {
  assert.deepEqual(parseRss("<rss><item><title>x"), []);
  assert.deepEqual(parseRss(""), []);
  assert.deepEqual(parseRss("kein xml"), []);
});

test("parseRss: höchstens 50 Items", () => {
  const many = Array.from({ length: 80 }, (_, i) => `<item><title>T${i}</title><link>https://a.ch/${i}</link></item>`).join("");
  assert.equal(parseRss(`<rss>${many}</rss>`).length, 50);
});
