import { test } from "node:test";
import assert from "node:assert/strict";
import { findDuplicate, jaccard, safeUrl, titleTokens, urlKey } from "./normalize";

test("urlKey: Tracking, Fragment, Slash und www weg", () => {
  const a = urlKey("https://www.Example.com/a/b/?utm_source=x&id=3#top");
  const b = urlKey("http://example.com/a/b?id=3&fbclid=abc");
  assert.equal(a, "example.com/a/b?id=3");
  assert.equal(a, b);
});

test("urlKey: fremde Protokolle und Unsinn ergeben null", () => {
  for (const u of ["javascript:alert(1)", "data:text/html,x", "ftp://x.ch/a", "nicht eine url", "", null, undefined]) {
    assert.equal(urlKey(u), null, String(u));
  }
  assert.equal(safeUrl("javascript:alert(1)"), null);
  assert.equal(safeUrl("https://a.ch/x#y"), "https://a.ch/x");
});

test("Titel: gleiche Idee in anderer Reihenfolge ist Duplikat", () => {
  const hit = findDuplicate("KI-Buchhaltung für KMU", [{ title: "Buchhaltung mit KI für KMU" }, { title: "Drohnen für Dachinspektion" }]);
  assert.equal(hit?.title, "Buchhaltung mit KI für KMU");
});

test("Titel: verschiedene Ideen sind kein Duplikat", () => {
  assert.equal(findDuplicate("Parkplatz-Sharing für Pendler", [{ title: "KI-Buchhaltung für KMU" }]), null);
});

test("jaccard: leere Titel ergeben 0", () => {
  assert.equal(jaccard(titleTokens(""), titleTokens("abc")), 0);
  assert.equal(jaccard(titleTokens("der die das"), titleTokens("der die das")), 0);
});
