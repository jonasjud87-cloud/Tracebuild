import test from "node:test";
import assert from "node:assert/strict";
import { cleanDate, cleanUrl, slugify, validateItem, validateProduct } from "./validate";

test("slugify wandelt Umlaute und Sonderzeichen um", () => {
  assert.equal(slugify("Tracebuild Müller & Söhne"), "tracebuild-mueller-soehne");
  assert.equal(slugify("!!!"), "produkt");
});

test("cleanUrl erlaubt nur https und interne Pfade", () => {
  assert.equal(cleanUrl("https://example.ch/a").ok, true);
  assert.equal(cleanUrl("/admin").ok, true);
  assert.equal(cleanUrl("//evil.com").ok, false);
  assert.equal(cleanUrl("javascript:alert(1)").ok, false);
  assert.equal(cleanUrl("http://example.ch").ok, false);
});

test("cleanDate prüft das Format", () => {
  assert.equal(cleanDate("2026-12-09").ok, true);
  assert.equal(cleanDate("09.12.2026").ok, false);
});

test("validateProduct verlangt Name beim Anlegen und prüft Phase", () => {
  assert.equal(validateProduct({}, false).ok, false);
  assert.equal(validateProduct({ phase: "unbekannt" }, true).ok, false);
  const ok = validateProduct({ name: " Neu ", phase: "beta" }, false);
  assert.equal(ok.ok && ok.value.name, "Neu");
});

test("validateItem setzt done_at passend zum Status", () => {
  const done = validateItem("milestones", { status: "erledigt" }, true);
  assert.ok(done.ok && typeof done.value.done_at === "string");
  const open = validateItem("milestones", { status: "geplant" }, true);
  assert.ok(open.ok && open.value.done_at === null);
  assert.equal(validateItem("links", { label: "A", url: "ftp://x" }, false).ok, false);
  assert.equal(validateItem("members", { role: "PM" }, false).ok, false);
});
