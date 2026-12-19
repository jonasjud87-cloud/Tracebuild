import { test } from "node:test";
import assert from "node:assert/strict";
import { AutomationError } from "./errors";
import { fakeStore } from "./fake-store";
import { findAutomation } from "./registry";
import { LEASE_MS, previewRun, resumeRun, startRun, toRunView, type RunnerDeps } from "./runner";
import type { AutomationDef, StepDef } from "./types";
import { schemaFor } from "./fields";

const ANNA = { id: "u-anna", name: "Anna" };
const BEN = { id: "u-ben", name: "Ben" };
const KEY = "22222222-2222-4222-8222-222222222222";
const KUNDE = { name: "Muster AG", email: "a@muster.ch" };

function setup(extra: AutomationDef[] = [], env = {}) {
  const { store, db } = fakeStore();
  const clock = { ms: Date.parse("2026-12-17T10:00:00Z") };
  const deps: RunnerDeps = { store, find: (k) => extra.find((d) => d.key === k) ?? findAutomation(k), env, now: () => new Date(clock.ms), uuid: () => crypto.randomUUID() };
  return { deps, db, clock };
}
const conflict = (re: RegExp) => (e: unknown) => e instanceof AutomationError && e.status === 409 && re.test(e.message);

const step = (key: string, run: StepDef["run"], kind: StepDef["kind"] = "intern"): StepDef => ({ key, label: key, kind, run });
const automation = (steps: StepDef[], requiredEnv: string[] = []): AutomationDef => ({
  key: "test",
  name: "Test",
  description: "",
  stage: "aktiv",
  requiredEnv,
  fields: [],
  schema: schemaFor([{ key: "name", label: "Name", type: "text", required: true, max: 10 }]),
  title: () => "Test",
  preview: async () => ({ actions: [], warnings: [] }),
  steps,
});
const args = (idempotencyKey = KEY, actor = ANNA) => ({ key: "test", input: { name: "x" }, idempotencyKey, actor });

test("Neuer Kunde: ein Kunde, Lauf fertig, Eingaben geleert, Schritt nur mit ID", async () => {
  const { deps, db } = setup();
  const { run, created } = await startRun(deps, { key: "neuer-kunde", input: KUNDE, idempotencyKey: KEY, actor: ANNA });
  assert.equal(created, true);
  assert.equal(run.status, "fertig");
  assert.deepEqual(run.input, {});
  assert.equal(db.runs[0].lease_id, null);
  assert.equal(db.customers.length, 1);
  assert.equal(db.customers[0].contact_name, null);
  assert.deepEqual(run.steps[0].output, { customerId: db.customers[0].id });
});

test("Neuer Vertrag: Entwurf für den Kunden, unbekannter Kunde ergibt keinen Lauf", async () => {
  const { deps, db } = setup();
  await startRun(deps, { key: "neuer-kunde", input: KUNDE, idempotencyKey: KEY, actor: ANNA });
  const customerId = db.customers[0].id;
  const { run } = await startRun(deps, { key: "neuer-vertrag", input: { customerId, title: "Wartung" }, idempotencyKey: crypto.randomUUID(), actor: ANNA });
  assert.equal(run.status, "fertig");
  assert.equal(db.contracts[0].customer_id, customerId);
  assert.match(db.contracts[0].body, /^ENTWURF – nicht rechtlich geprüft\n/);
  await assert.rejects(startRun(deps, { key: "neuer-vertrag", input: { customerId: KEY, title: "T" }, idempotencyKey: crypto.randomUUID(), actor: ANNA }), /Kunde nicht gefunden/);
  assert.equal(db.runs.length, 2);
});

test("Vorschau: schreibt nichts, warnt bei gleichem Namen", async () => {
  const { deps, db } = setup();
  assert.deepEqual((await previewRun(deps, "neuer-kunde", KUNDE)).warnings, []);
  assert.equal(db.writes, 0);
  await startRun(deps, { key: "neuer-kunde", input: KUNDE, idempotencyKey: KEY, actor: ANNA });
  const before = db.writes;
  assert.equal((await previewRun(deps, "neuer-kunde", { name: "muster  ag" })).warnings.length, 1);
  assert.equal(db.writes, before);
});

test("Gleicher Schlüssel nacheinander und parallel: ein Lauf, ein Kunde", async () => {
  const { deps, db } = setup();
  const start = () => startRun(deps, { key: "neuer-kunde", input: KUNDE, idempotencyKey: KEY, actor: ANNA });
  const both = await Promise.all([start(), start()]);
  assert.equal(both.filter((r) => r.created).length, 1);
  assert.equal((await start()).created, false);
  assert.equal(db.runs.length, 1);
  assert.equal(db.customers.length, 1);
});

test("Schlüssel einer anderen Person oder Automation: 409", async () => {
  const { deps, db } = setup([automation([step("a", async () => ({}))])]);
  await startRun(deps, args());
  await assert.rejects(startRun(deps, args(KEY, BEN)), conflict(/vergeben/));
  await assert.rejects(startRun(deps, { key: "neuer-kunde", input: KUNDE, idempotencyKey: KEY, actor: ANNA }), conflict(/vergeben/));
  assert.equal(db.customers.length, 0);
});

test("Nicht startbar: unbekannt 404, geplant, nicht eingerichtet und KI-Schritt 409", async () => {
  const { deps, db } = setup([automation([step("a", async () => ({}), "ki")])]);
  const start = (key: string) => startRun(deps, { ...args(), key });
  await assert.rejects(start("gibt-es-nicht"), (e) => e instanceof AutomationError && e.status === 404);
  await assert.rejects(start("kunden-onboarding"), conflict(/geplant/));
  await assert.rejects(start("github-repo"), conflict(/nicht eingerichtet/));
  await assert.rejects(start("test"), conflict(/KI-Schritte/));
  await assert.rejects(previewRun(deps, "test", { name: "x" }), conflict(/KI-Schritte/));
  assert.equal(db.writes, 0);
});

test("Fehler in Schritt 2: Wiederaufnahme wiederholt Schritt 1 nicht", async () => {
  const calls: string[] = [];
  let broken = true;
  const { deps } = setup([
    automation([
      step("a", async () => (calls.push("a"), { id: "1" })),
      step("b", async () => {
        calls.push("b");
        if (broken) throw new AutomationError("Dienst antwortet nicht.");
        return {};
      }),
      step("c", async () => (calls.push("c"), {})),
    ]),
  ]);
  const { run } = await startRun(deps, args());
  assert.equal(run.status, "fehler");
  assert.equal(run.error, "Dienst antwortet nicht.");
  assert.deepEqual(run.steps.map((s) => s.status), ["fertig", "fehler", "offen"]);
  assert.deepEqual(run.input, { name: "x" });
  assert.equal(toRunView(run, deps.find, deps.now()).canResume, true);
  broken = false;
  const resumed = await resumeRun(deps, run.id, BEN);
  assert.equal(resumed.status, "fertig");
  assert.equal(resumed.error, null);
  assert.deepEqual(calls, ["a", "b", "b", "c"]);
  assert.deepEqual(resumed.steps[0].output, { id: "1" });
  await assert.rejects(resumeRun(deps, run.id, ANNA), conflict(/fertig/));
});

test("Absturz nach dem Einfügen: Lease schützt, danach Übernahme ohne zweiten Datensatz", async () => {
  const { deps, db, clock } = setup();
  const save = deps.store.saveRun;
  deps.store.saveRun = async () => {
    throw new Error("Verbindung weg");
  };
  await assert.rejects(startRun(deps, { key: "neuer-kunde", input: KUNDE, idempotencyKey: KEY, actor: ANNA }));
  deps.store.saveRun = save;
  const id = db.runs[0].id;
  assert.equal(db.customers.length, 1);
  await assert.rejects(resumeRun(deps, id, ANNA), conflict(/aktiv/));
  clock.ms += LEASE_MS + 1;
  assert.equal((await resumeRun(deps, id, ANNA)).status, "fertig");
  assert.equal(db.customers.length, 1);
});

test("Wiederaufnahme parallel: nur eine Person gewinnt", async () => {
  let broken = true;
  let calls = 0;
  const { deps } = setup([
    automation([
      step("a", async () => {
        calls++;
        if (broken) throw new AutomationError("kaputt");
        return {};
      }),
    ]),
  ]);
  const { run } = await startRun(deps, args());
  broken = false;
  const r = await Promise.allSettled([resumeRun(deps, run.id, ANNA), resumeRun(deps, run.id, BEN)]);
  assert.deepEqual(r.map((x) => x.status).sort(), ["fulfilled", "rejected"]);
  assert.equal(calls, 2);
});

test("Alter Runner schreibt nach der Übernahme nichts mehr", async () => {
  let release = () => {};
  const gate = new Promise<void>((resolve) => (release = resolve));
  const calls: string[] = [];
  let first = true;
  const { deps, db, clock } = setup([
    automation([
      step("a", async ({ userId }) => {
        calls.push(`a:${userId}`);
        if (!first) return { by: "neu" };
        first = false;
        await gate;
        return { by: "alt" };
      }),
      step("b", async ({ userId }) => (calls.push(`b:${userId}`), {})),
    ]),
  ]);
  const old = startRun(deps, args());
  while (calls.length === 0) await new Promise((r) => setImmediate(r));
  clock.ms += LEASE_MS + 1;
  await resumeRun(deps, db.runs[0].id, BEN);
  const writes = db.writes;
  release();
  assert.equal((await old).run.steps[0].output.by, "neu");
  assert.equal(db.writes, writes);
  assert.deepEqual(calls, ["a:u-anna", "a:u-ben", "b:u-ben"]);
});

test("Geheimnisse: Token weder im Lauf noch in der Antwort, Unbekanntes nur allgemein", async (t) => {
  t.mock.method(console, "error", () => undefined);
  const secret = "ghp_sehrgeheim";
  for (const [error, expected] of [
    [new AutomationError(`GitHub lehnt ${secret} ab ${"x".repeat(400)}`), /^GitHub lehnt \*\*\* ab x+$/],
    [new Error(`Rohantwort mit ${secret}`), /^Unerwarteter Fehler$/],
  ] as const) {
    const { deps, db } = setup([automation([step("a", async () => Promise.reject(error))], ["X_TOKEN"])], { X_TOKEN: secret });
    const { run } = await startRun(deps, args());
    assert.match(run.error ?? "", expected);
    assert.ok((run.error ?? "").length <= 300);
    assert.ok(!JSON.stringify([db.runs, toRunView(run, deps.find, deps.now())]).includes(secret));
  }
});

test("Ansicht des Laufs: ohne Eingaben, Schlüssel und Lease", async () => {
  const { deps } = setup([automation([step("a", async () => Promise.reject(new AutomationError("kaputt")))])]);
  const { run } = await startRun(deps, args());
  const view = toRunView(run, deps.find, deps.now());
  for (const k of ["input", "idempotency_key", "lease_id", "lease_until", "started_by"]) assert.ok(!(k in view), k);
});

test("Gleicher Schlüssel mit anderer Eingabe: 409 statt fremdes Ergebnis", async () => {
  const { deps, db } = setup();
  const start = (name: string) => startRun(deps, { key: "neuer-kunde", input: { name }, idempotencyKey: KEY, actor: ANNA });
  await start("Muster AG");
  await assert.rejects(start("Andere AG"), conflict(/vergeben/));
  assert.equal(db.customers.length, 1);
});

test("Nachträglich gesperrt: Fortsetzen mit KI-Schritt oder fehlender Env 409, Lauf unverändert", async () => {
  const def = automation([step("a", async () => Promise.reject(new AutomationError("kaputt")))]);
  const { deps, db } = setup([def]);
  const { run } = await startRun(deps, args());
  const writes = db.writes;
  def.steps[0].kind = "ki";
  await assert.rejects(resumeRun(deps, run.id, ANNA), conflict(/KI-Schritte/));
  def.steps[0].kind = "intern";
  def.requiredEnv = ["X_TOKEN"];
  await assert.rejects(resumeRun(deps, run.id, ANNA), conflict(/nicht eingerichtet/));
  assert.equal(db.writes, writes);
});

test("Vertrag: Absturz nach dem Einfügen, zwei Übernahmen parallel, ein Entwurf", async () => {
  const { deps, db, clock } = setup();
  await startRun(deps, { key: "neuer-kunde", input: KUNDE, idempotencyKey: KEY, actor: ANNA });
  const save = deps.store.saveRun;
  deps.store.saveRun = async () => {
    throw new Error("Verbindung weg");
  };
  await assert.rejects(startRun(deps, { key: "neuer-vertrag", input: { customerId: db.customers[0].id, title: "Wartung" }, idempotencyKey: crypto.randomUUID(), actor: ANNA }));
  deps.store.saveRun = save;
  const id = db.runs[1].id;
  clock.ms += LEASE_MS + 1;
  assert.equal(toRunView(db.runs[1], deps.find, deps.now()).canResume, true);
  const r = await Promise.allSettled([resumeRun(deps, id, ANNA), resumeRun(deps, id, BEN)]);
  assert.deepEqual(r.map((x) => x.status).sort(), ["fulfilled", "rejected"]);
  assert.equal(db.contracts.length, 1);
  assert.equal(db.runs[1].status, "fertig");
});

test("Alter Runner scheitert nach der Übernahme: der fertige Lauf bleibt fertig", async () => {
  let fail = (_e: Error) => {};
  const gate = new Promise<never>((_resolve, reject) => (fail = reject));
  let calls = 0;
  const { deps, db, clock } = setup([automation([step("a", async () => (calls++ === 0 ? gate : {}))])]);
  const old = startRun(deps, args());
  while (calls === 0) await new Promise((r) => setImmediate(r));
  clock.ms += LEASE_MS + 1;
  await resumeRun(deps, db.runs[0].id, BEN);
  fail(new AutomationError("zu spät"));
  assert.equal((await old).run.status, "fertig");
  assert.equal(db.runs[0].error, null);
});
