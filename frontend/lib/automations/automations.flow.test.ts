/** Routen von der Anfrage bis zum Speicher: Wiederholung, Fortsetzen und was in Antwort, Audit und Log landet. */
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import * as nodeModule from "node:module";
import { fakeStore } from "./fake-store";

interface ResolveResult { url: string; shortCircuit?: boolean }
type Context = { parentURL?: string };
type NextResolve = (specifier: string, context: Context) => ResolveResult;
const { registerHooks } = nodeModule as unknown as {
  registerHooks(hooks: { resolve(specifier: string, context: Context, nextResolve: NextResolve): ResolveResult }): void;
};

type Insert = { table: string; row: Record<string, unknown> };
const world = { ...fakeStore(), inserts: [] as Insert[] };
const admin = { from: (table: string) => ({ insert: async (row: Record<string, unknown>) => (world.inserts.push({ table, row }), { error: null }) }) };
(globalThis as unknown as { __automationsFlow: unknown }).__automationsFlow = { world, admin };

const F = "globalThis.__automationsFlow";
const USER = `{ id: "u1", email: "tracebuild.info@gmail.com", email_confirmed_at: "2026-01-01T00:00:00Z", user_metadata: { full_name: "Anna Admin" } }`;
const STUBS: Record<string, string> = {
  "@/lib/supabase/server": `export async function createClient() { return { auth: { getUser: async () => ({ data: { user: ${USER} } }) } }; }`,
  "@/lib/supabase/admin": `export function createAdminClient() { return ${F}.admin; }`,
};
const STORE_STUB = `export function supabaseAutomationStore() { return ${F}.world.store; }`;

registerHooks({
  resolve(specifier, context, nextResolve) {
    const stub = specifier === "./store" && context.parentURL?.endsWith("/automations/server.ts") ? STORE_STUB : STUBS[specifier];
    if (stub !== undefined) return { url: `data:text/javascript,${encodeURIComponent(stub)}`, shortCircuit: true };
    if (specifier === "next/server" || specifier === "next/headers") return nextResolve(`${specifier}.js`, context);
    return nextResolve(specifier, context);
  },
});

type Handler = (req: Request, ctx: { params: { id: string; key: string } }) => Promise<Response>;
type Json = { data: { id: string; status: string } & Record<string, unknown>; error: string | null };

async function post(path: string, body: unknown, params: Partial<{ id: string; key: string }> = {}) {
  const mod = (await import(`../../app/api/portal/automations/${path}/route`)) as { POST: Handler };
  const res = await mod.POST(new Request("http://localhost/", { method: "POST", body: JSON.stringify(body) }), { params: { id: "", key: "", ...params } });
  return { status: res.status, json: (await res.json()) as Json };
}

const KEY = "33333333-3333-4333-8333-333333333333";
const KUNDE = { name: "Geheimfirma AG", contactName: "Petra Person", email: "petra@geheim.ch", phone: "044 555 66 77", address: "Geheimweg 1", notes: "Vertraulich" };
const PERSONAL = /Geheimfirma|Petra|petra@geheim|044 555|Geheimweg|Vertraulich/;
const start = (patch: Record<string, unknown> = {}) => post("runs", { key: "neuer-kunde", input: KUNDE, idempotencyKey: KEY, confirm: true, ...patch });

beforeEach(() => {
  Object.assign(world, fakeStore(), { inserts: [] });
});

test("Start zweimal und parallel: 201 einmal, sonst 200, ein Kunde, ein Audit-Eintrag", async () => {
  const both = await Promise.all([start(), start()]);
  assert.deepEqual(both.map((r) => r.status).sort(), [200, 201]);
  assert.equal((await start()).status, 200);
  assert.equal(new Set(both.map((r) => r.json.data.id)).size, 1);
  assert.equal(world.db.customers.length, 1);
  assert.equal(world.inserts.length, 1);
});

test("Audit ohne Kundendaten, Antwort ohne Eingaben, Schlüssel und Lease", async () => {
  const { json } = await start();
  const [{ table, row }] = world.inserts;
  assert.equal(table, "audit_log");
  assert.equal(row.action, "automation_run");
  assert.equal(row.org_id, null);
  assert.equal(row.target_id, json.data.id);
  assert.deepEqual(row.meta, { automation: "neuer-kunde", status: "fertig" });
  assert.ok(!PERSONAL.test(JSON.stringify(row)));
  for (const k of ["input", "idempotency_key", "lease_id", "lease_until", "started_by"]) assert.ok(!(k in json.data), k);
  assert.deepEqual(world.db.runs[0].input, {});
  assert.ok(!PERSONAL.test(JSON.stringify(world.db.runs[0].steps)));
});

test("Datenbankfehler mit Kundendaten: weder in Antwort, Schritten, Fehler noch Log; Fortsetzen schreibt eigenes Audit", async (t) => {
  const log = t.mock.method(console, "error", () => undefined);
  const insert = world.store.insertCustomer;
  world.store.insertCustomer = async () => {
    throw new Error(`Failing row contains (${Object.values(KUNDE).join(", ")})`);
  };
  const failed = await start();
  assert.equal(failed.json.data.status, "fehler");
  const run = world.db.runs[0];
  assert.equal(run.error, "Unerwarteter Fehler");
  assert.ok(!PERSONAL.test(JSON.stringify([run.steps, run.error, failed.json.data.steps, failed.json.data.error, world.inserts])));
  assert.ok(log.mock.callCount() > 0);
  assert.ok(!PERSONAL.test(JSON.stringify(log.mock.calls.map((c) => c.arguments))));

  world.store.insertCustomer = insert;
  const resumed = await post("runs/[id]/resume", {}, { id: run.id });
  assert.equal(resumed.status, 200);
  assert.equal(resumed.json.data.status, "fertig");
  assert.deepEqual(world.inserts.map((i) => i.row.action), ["automation_run", "automation_resume"]);
  assert.deepEqual(world.db.runs[0].input, {});
  assert.equal((await post("runs/[id]/resume", {}, { id: run.id })).status, 409);
  assert.equal(world.db.customers.length, 1);
});

test("GitHub mit gesetzter Env und geplante: Vorschau, Start und Fortsetzen 409, nichts geschrieben", async (t) => {
  const names = ["AUTOMATION_GITHUB_TOKEN", "AUTOMATION_GITHUB_OWNER"];
  const before = names.map((n) => process.env[n]);
  t.after(() => names.forEach((n, i) => (before[i] === undefined ? delete process.env[n] : (process.env[n] = before[i]))));
  for (const n of names) process.env[n] = "gesetzt";
  for (const [key, input] of [["github-repo", { name: "x", visibility: "private" }], ["architect-mandant", {}], ["kunden-onboarding", {}]] as const) {
    assert.equal((await post("[key]/preview", { input }, { key })).status, 409, key);
    assert.equal((await start({ key, input })).status, 409, key);
    assert.equal(world.db.writes, 0);
    const row = await world.store.insertRun({ automation_key: key, title: key, input, input_hash: "h", steps: [], started_by: "u1", started_by_name: "Anna", idempotency_key: crypto.randomUUID(), lease_id: KEY, lease_until: new Date(0).toISOString() });
    assert.equal((await post("runs/[id]/resume", {}, { id: row?.id })).status, 409, key);
    world.db.writes = 0;
  }
  assert.equal(world.inserts.length, 0);
});

test("Anfrage mit fremden Feldern: started_by oder run_id lassen sich nicht unterschieben", async () => {
  assert.equal((await start({ started_by: "u2" })).status, 400);
  assert.equal((await start({ input: { ...KUNDE, run_id: KEY } })).status, 400);
  assert.equal(world.db.writes, 0);
});
