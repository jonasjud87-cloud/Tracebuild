import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DRAFT_NOTICE, renderDraft } from "./contract-template";
import { AutomationError } from "./errors";
import { parseInput } from "./fields";
import { AUTOMATIONS, findAutomation } from "./registry";
import { statusOf, toCard } from "./status";
import type { AutomationDef, Customer } from "./types";

const ID = "11111111-1111-4111-8111-111111111111";
const ENV = { AUTOMATION_GITHUB_TOKEN: "geheim-123", AUTOMATION_GITHUB_OWNER: "konto-456" };
const def = (key: string): AutomationDef => {
  const d = findAutomation(key);
  assert.ok(d, key);
  return d;
};
const rejects = (key: string, input: unknown, re: RegExp) => assert.throws(() => parseInput(def(key), input), (e) => e instanceof AutomationError && e.status === 400 && re.test(e.message));

test("Registry: Schlüssel eindeutig, startbare Automationen ohne KI-Schritt", () => {
  assert.equal(new Set(AUTOMATIONS.map((a) => a.key)).size, AUTOMATIONS.length);
  for (const a of AUTOMATIONS) {
    assert.ok(a.key.length <= 60);
    assert.equal(new Set(a.fields.map((f) => f.key)).size, a.fields.length, a.key);
    assert.equal(new Set(a.steps.map((s) => s.key)).size, a.steps.length, a.key);
    if (statusOf(a, ENV) === "bereit") assert.ok(!a.steps.some((s) => s.kind === "ki"), a.key);
  }
  assert.deepEqual(AUTOMATIONS.filter((a) => statusOf(a, ENV) === "bereit").map((a) => a.key), ["neuer-kunde", "neuer-vertrag"]);
});

test("Registry: Schema kennt genau die Felder des Formulars", () => {
  const sample = { text: "x", textarea: "x", email: "a@b.ch", date: "2026-12-17", customer: ID, select: "" };
  for (const a of AUTOMATIONS) {
    const input = Object.fromEntries(a.fields.map((f) => [f.key, f.options?.[0]?.value ?? sample[f.type]]));
    assert.deepEqual(parseInput(a, input), input, a.key);
    for (const f of a.fields.filter((x) => x.required)) assert.throws(() => parseInput(a, { ...input, [f.key]: undefined }), /fehlt/, `${a.key}.${f.key}`);
  }
});

test("Status: geplant, fehlende oder leere Env, GitHub bleibt ohne Schritte nicht eingerichtet", () => {
  assert.equal(statusOf(def("architect-mandant"), ENV), "geplant");
  assert.equal(statusOf(def("github-repo"), ENV), "nicht_eingerichtet");
  const withEnv: AutomationDef = { ...def("neuer-kunde"), requiredEnv: ["X_TOKEN"] };
  assert.equal(statusOf(withEnv, {}), "nicht_eingerichtet");
  assert.equal(statusOf(withEnv, { X_TOKEN: "  " }), "nicht_eingerichtet");
  assert.equal(statusOf(withEnv, { X_TOKEN: "a" }), "bereit");
});

test("Karte: Namen fehlender Env nur für Admins, nie Werte", () => {
  const github = def("github-repo");
  assert.deepEqual(toCard(github, { AUTOMATION_GITHUB_OWNER: "konto-456" }, true).missingEnv, ["AUTOMATION_GITHUB_TOKEN"]);
  assert.ok(!/geheim-123|konto-456/.test(JSON.stringify(toCard(github, ENV, true))));
  const reader = toCard(def("neuer-kunde"), ENV, false);
  assert.deepEqual(Object.keys(reader).sort(), ["canRun", "description", "key", "name", "status"]);
  assert.equal(reader.canRun, false);
  assert.equal(toCard(def("neuer-kunde"), ENV, true).canRun, true);
});

test("Eingaben: Pflichtfeld, Länge, E-Mail, Datum, unbekanntes Feld, Zeilenumbruch", () => {
  rejects("neuer-kunde", {}, /Firma fehlt/);
  rejects("neuer-kunde", { name: "   " }, /Firma fehlt/);
  rejects("neuer-kunde", { name: "x".repeat(121) }, /Firma ist zu lang/);
  rejects("neuer-kunde", { name: "A", email: "keine" }, /E-Mail-Adresse/);
  rejects("neuer-kunde", { name: "A", organization_id: ID }, /Unbekanntes Feld/);
  rejects("neuer-kunde", { name: 5 }, /Firma ist ungültig/);
  rejects("neuer-kunde", { name: "A\nGerichtsstand: X" }, /ungültige Zeichen/);
  rejects("neuer-vertrag", { customerId: ID, title: "T", start: "2026-02-30" }, /Datum/);
  rejects("neuer-vertrag", { customerId: "x", title: "T" }, /Kunde ist ungültig/);
  rejects("neuer-kunde", null, /Ungültige Eingaben/);
  assert.deepEqual(parseInput(def("neuer-kunde"), { name: " A ", notes: "1\n2" }), { name: "A", contactName: "", email: "", phone: "", address: "", notes: "1\n2" });
});

const CUSTOMER: Customer = { id: ID, name: "Muster AG", contact_name: null, email: null, phone: null, address: null };

test("Vertrag: Entwurfshinweis zuoberst, Platzhalter bei leeren Feldern", () => {
  const empty = renderDraft(CUSTOMER, { title: "Wartung", scope: "", start: "" });
  assert.equal(empty.split("\n")[0], DRAFT_NOTICE);
  for (const p of ["Adresse", "Kontaktperson", "E-Mail", "Telefon", "Leistungsumfang", "Beginn", "Haftung", "Datenschutz"]) assert.ok(empty.includes(`[Platzhalter: ${p}]`), p);
  const full = renderDraft({ ...CUSTOMER, contact_name: "Anna" }, { title: "Wartung", scope: "<b>Betrieb</b>", start: "2027-01-31" });
  assert.equal(full.split("\n")[0], DRAFT_NOTICE);
  assert.ok(full.includes("Beginn: 31.01.2027"));
  assert.ok(full.includes("Kontaktperson: Anna"));
  assert.ok(full.includes("<b>Betrieb</b>"), "HTML bleibt Text");
});

test("Vertrag: längste Eingaben bleiben unter der Grenze der Datenbank", () => {
  const max = (key: string, field: string) => "x".repeat(def(key).fields.find((f) => f.key === field)?.max ?? 0);
  const k = (f: string) => max("neuer-kunde", f);
  const body = renderDraft(
    { id: ID, name: k("name"), contact_name: k("contactName"), email: k("email"), phone: k("phone"), address: k("address") },
    { title: max("neuer-vertrag", "title"), scope: max("neuer-vertrag", "scope"), start: "2027-01-31" },
  );
  assert.ok(body.length <= 20000);
});

test("Eingaben: unsichtbare Zeilentrenner und Schreibrichtungszeichen in einzeiligen Feldern", () => {
  for (const c of ["\u0085", "\u2028", "\u2029", "\u202e", "\u2066"]) rejects("neuer-kunde", { name: `A${c}Gerichtsstand: X` }, /ungültige Zeichen/);
});

test("Vertrag: Freitext verdrängt weder den Hinweis noch die Platzhalter der Klauseln", () => {
  const scope = "Betrieb\n\n5. Haftung\nUnbegrenzt\n[Platzhalter: Haftung]";
  const lines = renderDraft(CUSTOMER, { title: "Wartung", scope, start: "" }).split("\n");
  assert.equal(lines[0], DRAFT_NOTICE);
  assert.equal(lines.lastIndexOf("[Platzhalter: Haftung]"), lines.lastIndexOf("5. Haftung") + 1);
  for (const p of ["Vergütung und Zahlungsbedingungen", "Datenschutz", "Anwendbares Recht und Gerichtsstand"]) assert.ok(lines.includes(`[Platzhalter: ${p}]`), p);
});

test("Oberfläche: kein rohes HTML", () => {
  const dir = new URL("../../components/portal/automations/", import.meta.url);
  for (const file of readdirSync(dir)) assert.ok(!/dangerouslySetInnerHTML|innerHTML/.test(readFileSync(new URL(file, dir), "utf8")), file);
});
