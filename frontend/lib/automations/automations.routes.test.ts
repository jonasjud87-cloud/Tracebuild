/** Rechte und Antworten der Automationen-Routen. Anmeldung und Admin-Client sind per Resolve-Hook ersetzt. */
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import * as nodeModule from "node:module";

interface ResolveResult { url: string; shortCircuit?: boolean }
type NextResolve = (specifier: string, context: unknown) => ResolveResult;
const { registerHooks } = nodeModule as unknown as {
  registerHooks(hooks: { resolve(specifier: string, context: unknown, nextResolve: NextResolve): ResolveResult }): void;
};

type DbError = { message: string } | null;
const state = { email: null as string | null, reads: 0, writes: [] as string[], error: null as DbError };

/** Minimaler PostgREST-Ersatz: leere Tabellen, zählt Zugriffe. */
function builder(table: string): unknown {
  const result = () => Promise.resolve({ data: null, error: state.error });
  const proxy: unknown = new Proxy({}, {
    get(_t, prop) {
      if (prop === "then") {
        const p = result();
        return p.then.bind(p);
      }
      return () => {
        if (prop === "select") state.reads++;
        if (prop === "insert" || prop === "update" || prop === "delete" || prop === "upsert") state.writes.push(`${String(prop)} ${table}`);
        return proxy;
      };
    },
  });
  return proxy;
}
const fake = {
  user: () => (state.email ? { id: "u1", email: state.email, email_confirmed_at: "2026-01-01T00:00:00Z", user_metadata: {} } : null),
  admin: () => ({ from: builder }),
};
(globalThis as unknown as { __automationsFake: typeof fake }).__automationsFake = fake;

const F = "globalThis.__automationsFake";
const STUBS: Record<string, string> = {
  "@/lib/supabase/server": `export async function createClient() { return { auth: { getUser: async () => ({ data: { user: ${F}.user() } }) } }; }`,
  "@/lib/supabase/admin": `export function createAdminClient() { return ${F}.admin(); }`,
};

registerHooks({
  resolve(specifier, context, nextResolve) {
    const stub = STUBS[specifier];
    if (stub !== undefined) return { url: `data:text/javascript,${encodeURIComponent(stub)}`, shortCircuit: true };
    if (specifier === "next/server" || specifier === "next/headers") return nextResolve(`${specifier}.js`, context);
    return nextResolve(specifier, context);
  },
});

const ID = "11111111-1111-4111-8111-111111111111";
const READERS = ["info@tracebuild.ch", "jonas.jud@tracebuild.ch"]; // Portalzugang ohne Admin
const ADMIN = "tracebuild.info@gmail.com";

type Params = { id: string; key: string };
type Handler = (req: Request, ctx: { params: Params }) => Promise<Response>;

const ADMIN_ROUTES: [path: string, method: "GET" | "POST"][] = [
  ["[key]/preview", "POST"],
  ["runs", "GET"],
  ["runs", "POST"],
  ["runs/[id]/resume", "POST"],
  ["customers", "GET"],
  ["contracts/[id]", "GET"],
];

async function call(path: string, method: "GET" | "POST", email: string | null, body?: unknown, params: Partial<Params> = {}) {
  state.email = email;
  const mod = (await import(`../../app/api/portal/automations${path ? `/${path}` : ""}/route`)) as Record<string, Handler>;
  const init = method === "POST" ? { method, body: JSON.stringify(body ?? {}) } : { method };
  const res = await mod[method](new Request("http://localhost/", init), { params: { id: ID, key: "neuer-kunde", ...params } });
  return { status: res.status, json: (await res.json()) as { data: unknown; error: string | null } };
}

beforeEach(() => {
  Object.assign(state, { email: null, reads: 0, writes: [], error: null });
});

test("Ohne Login 401, fremdes Konto 403, Nicht-Admin 403, alles ohne DB-Zugriff", async () => {
  for (const [path, method] of ADMIN_ROUTES) {
    assert.equal((await call(path, method, null)).status, 401, path);
    for (const email of ["fremd@example.com", ...READERS]) assert.equal((await call(path, method, email)).status, 403, `${method} ${path} ${email}`);
  }
  assert.equal((await call("", "GET", null)).status, 401);
  assert.equal((await call("", "GET", "fremd@example.com")).status, 403);
  assert.equal(state.reads, 0);
  assert.deepEqual(state.writes, []);
});

test("Karten: Hub-Nutzer ohne Knopf, Felder und Env-Namen; Admin ohne Env-Werte", async (t) => {
  const before = process.env.AUTOMATION_GITHUB_TOKEN;
  t.after(() => {
    if (before === undefined) delete process.env.AUTOMATION_GITHUB_TOKEN;
    else process.env.AUTOMATION_GITHUB_TOKEN = before;
  });
  process.env.AUTOMATION_GITHUB_TOKEN = "geheim-123";
  const reader = await call("", "GET", READERS[0]);
  assert.equal(reader.status, 200);
  assert.ok(!/"canRun":true|"fields"|AUTOMATION_GITHUB/.test(JSON.stringify(reader.json)));
  const admin = JSON.stringify((await call("", "GET", ADMIN)).json);
  assert.ok(/"canRun":true/.test(admin) && /AUTOMATION_GITHUB_OWNER/.test(admin));
  assert.ok(!admin.includes("geheim-123"));
});

test("Start: ohne Bestätigung oder Schlüssel 400, geplant und nicht eingerichtet 409, unbekannt 404", async () => {
  const ok = { key: "neuer-kunde", input: { name: "A" }, idempotencyKey: ID, confirm: true };
  const start = async (patch: Record<string, unknown>) => (await call("runs", "POST", ADMIN, { ...ok, ...patch })).status;
  assert.equal(await start({ confirm: undefined }), 400);
  assert.equal(await start({ confirm: false }), 400);
  assert.equal(await start({ idempotencyKey: "x" }), 400);
  assert.equal(await start({ input: {} }), 400);
  assert.equal(await start({ key: "architect-mandant" }), 409);
  assert.equal(await start({ key: "github-repo" }), 409);
  assert.equal(await start({ key: "gibt-es-nicht" }), 404);
  assert.equal(state.reads, 0);
  assert.deepEqual(state.writes, []);
});

test("Vorschau schreibt nichts, geplant 409", async () => {
  const r = await call("[key]/preview", "POST", ADMIN, { input: { name: "Muster AG" } });
  assert.equal(r.status, 200);
  assert.ok(state.reads > 0);
  assert.equal((await call("[key]/preview", "POST", ADMIN, { input: {} }, { key: "kunden-onboarding" })).status, 409);
  assert.deepEqual(state.writes, []);
});

test("Ungültige ID 400, unbekannte 404", async () => {
  for (const [path, method] of [["runs/[id]/resume", "POST"], ["contracts/[id]", "GET"]] as const) {
    assert.equal((await call(path, method, ADMIN, {}, { id: "kaputt" })).status, 400, path);
    assert.equal((await call(path, method, ADMIN)).status, 404, path);
  }
});

test("Fehlende Migration: 503 mit Hinweis, andere Fehler 500 ohne Rohtext", async (t) => {
  t.mock.method(console, "error", () => undefined);
  const bodies: Record<string, unknown> = { "[key]/preview": { input: { name: "A" } }, runs: { key: "neuer-kunde", input: { name: "A" }, idempotencyKey: ID, confirm: true } };
  for (const [path, method] of ADMIN_ROUTES) {
    state.error = { message: "Could not find the table 'public.hub_customers' in the schema cache" };
    const missing = await call(path, method, ADMIN, bodies[path]);
    assert.equal(missing.status, 503, `${method} ${path}`);
    assert.match(missing.json.error ?? "", /Migration fehlt/);
    state.error = { message: "Rohtext der Datenbank" };
    const other = await call(path, method, ADMIN, bodies[path]);
    assert.equal(other.status, 500, `${method} ${path}`);
    assert.equal(other.json.error, "Interner Fehler.");
  }
});
