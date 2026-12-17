/**
 * Rechte der Ideen-Routen und des Ticks. Anmeldung, Admin-Client, Modellclient und waitUntil sind per
 * Resolve-Hook durch Attrappen ersetzt; der Produktivcode bleibt unverändert.
 */
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import * as nodeModule from "node:module";

interface ResolveResult { url: string; shortCircuit?: boolean }
type NextResolve = (specifier: string, context: unknown) => ResolveResult;
const { registerHooks } = nodeModule as unknown as {
  registerHooks(hooks: { resolve(specifier: string, context: unknown, nextResolve: NextResolve): ResolveResult }): void;
};

const state = { email: null as string | null, db: 0, background: 0, clients: 0 };
const fake = {
  user: () => (state.email ? { id: "u1", email: state.email, email_confirmed_at: "2026-01-01T00:00:00Z", user_metadata: {} } : null),
  admin: () => {
    state.clients++;
    const hit = () => {
      state.db++;
      throw new Error("DB-Zugriff");
    };
    return { from: hit, rpc: hit };
  },
  background: () => {
    state.background++;
  },
};
(globalThis as unknown as { __ideasFake: typeof fake }).__ideasFake = fake;

const F = "globalThis.__ideasFake";
const STUBS: Record<string, string> = {
  "@/lib/supabase/server": `export async function createClient() { return { auth: { getUser: async () => ({ data: { user: ${F}.user() } }) } }; }`,
  "@/lib/supabase/admin": `export function createAdminClient() { return ${F}.admin(); }`,
  "@/lib/anthropic": `export const anthropic = { messages: { create() { throw new Error("Modellaufruf"); } } };`,
  "@vercel/functions": `export function waitUntil() { ${F}.background(); }`,
};

registerHooks({
  resolve(specifier, context, nextResolve) {
    const stub = STUBS[specifier];
    if (stub !== undefined) return { url: `data:text/javascript,${encodeURIComponent(stub)}`, shortCircuit: true };
    // Next löst diese Pfade im Bundler auf, Node braucht die Endung.
    if (specifier === "next/server" || specifier === "next/headers") return nextResolve(`${specifier}.js`, context);
    return nextResolve(specifier, context);
  },
});

const ID = "11111111-1111-4111-8111-111111111111";
const READER = "info@tracebuild.ch"; // Portalzugang, weder Admin noch Bewerter
const RATER = "jonas.jud@tracebuild.ch"; // Bewerter ohne Admin-Konto
const ADMIN = "tracebuild.info@gmail.com"; // Admin ohne Stimme
const SECRET = "t".repeat(40);

type Handler = (req: Request, ctx: { params: { id: string } }) => Promise<Response>;
const load = async (path: string, method: string): Promise<Handler> => ((await import(`../../app/api/${path}/route`)) as Record<string, Handler>)[method];

const ROUTES = {
  run: ["portal/ideas/runs", "POST"],
  elaborate: ["portal/ideas/[id]/elaborate", "POST"],
  adopt: ["portal/ideas/[id]/adopt", "POST"],
  settings: ["portal/ideas/settings", "PATCH"],
  rating: ["portal/ideas/[id]/rating", "PUT"],
} as const;

async function call(route: keyof typeof ROUTES, email: string | null, id = ID): Promise<number> {
  state.email = email;
  const [path, method] = ROUTES[route];
  const handler = await load(path, method);
  // Ungültiger Body: Wer die Rechteprüfung passiert, erhält 400 statt 403.
  return (await handler(new Request("http://localhost/", { method, body: "{" }), { params: { id } })).status;
}

beforeEach(() => {
  Object.assign(state, { email: null, db: 0, background: 0, clients: 0 });
});

test("Ideen-Routen: ohne Login 401, fremdes Konto 403", async () => {
  for (const r of Object.keys(ROUTES) as (keyof typeof ROUTES)[]) {
    assert.equal(await call(r, null), 401, r);
    assert.equal(await call(r, "fremd@example.com"), 403, r);
  }
  assert.equal(state.clients, 0);
});

test("Lesende Ideen-Routen: ohne Login 401, fremdes Konto 403, Portalkonto darf lesen", async (t) => {
  t.mock.method(console, "error", () => undefined);
  for (const path of ["portal/ideas", "portal/ideas/summary", "portal/ideas/[id]", "portal/ideas/settings"]) {
    const GET = await load(path, "GET");
    const get = async (email: string | null) => {
      state.email = email;
      return (await GET(new Request("http://localhost/"), { params: { id: ID } })).status;
    };
    const before = state.clients;
    assert.equal(await get(null), 401, path);
    assert.equal(await get("fremd@example.com"), 403, path);
    assert.equal(state.clients, before, path);
    // Gegenprobe: Ein Bewerter kommt an der Prüfung vorbei (Fehler 500 oder Antwort aus der DB-Attrappe).
    assert.ok(![401, 403].includes(await get(RATER)), path);
  }
});

test("Lauf starten, Ausarbeiten, Übernehmen, Einstellungen: Nicht-Admin 403 ohne DB-Zugriff", async () => {
  for (const r of ["run", "elaborate", "adopt", "settings"] as const) {
    for (const email of [READER, RATER]) assert.equal(await call(r, email), 403, `${r} ${email}`);
  }
  assert.equal(state.db, 0);
  assert.equal(state.background, 0);
});

test("Bewerten: Nicht-Bewerter 403 ohne DB-Zugriff, auch als Admin", async () => {
  for (const email of [READER, ADMIN]) assert.equal(await call("rating", email), 403, email);
  assert.equal(state.db, 0);
});

test("Gegenprobe: Berechtigte passieren die Rechteprüfung", async () => {
  assert.equal(await call("elaborate", ADMIN, "kaputt"), 400);
  assert.equal(await call("adopt", ADMIN, "kaputt"), 400);
  assert.equal(await call("settings", ADMIN), 400);
  assert.equal(await call("rating", RATER), 400);
  assert.equal(state.db, 0);
});

test("Tick: ohne, mit falschem oder zu kurzem Secret 401 ohne Admin-Client", async (t) => {
  const before = process.env.CRON_SECRET;
  t.after(() => {
    if (before === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = before;
  });
  t.mock.method(console, "error", () => undefined);
  const GET = (await load("v1/internal/ideas-tick", "GET")) as unknown as (req: Request) => Promise<Response>;
  const tick = async (authorization?: string) => (await GET(new Request("http://localhost/", { headers: authorization ? { authorization } : {} }))).status;

  process.env.CRON_SECRET = SECRET;
  assert.equal(await tick(), 401);
  assert.equal(await tick(`Bearer ${"x".repeat(40)}`), 401);
  assert.equal(await tick(SECRET), 401);
  process.env.CRON_SECRET = "kurz";
  assert.equal(await tick("Bearer kurz"), 401);
  delete process.env.CRON_SECRET;
  assert.equal(await tick("Bearer "), 401);
  assert.equal(state.clients, 0);

  process.env.CRON_SECRET = SECRET;
  assert.notEqual(await tick(`Bearer ${SECRET}`), 401, "Gegenprobe");
  assert.equal(state.clients, 1);
});
