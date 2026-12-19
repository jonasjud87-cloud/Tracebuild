/** Bedingungen der Schreibzugriffe: Sie tragen die Sperre gegen doppelte Ausführung. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { supabaseAutomationStore } from "./store";

type Reply = { status: number; body: unknown };

function setup(replies: Reply[]) {
  const calls: { method: string; url: URL }[] = [];
  const client = createClient("http://localhost", "test", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (url, init) => {
        calls.push({ method: init?.method ?? "GET", url: new URL(String(url)) });
        const r = replies.shift() ?? { status: 200, body: [] };
        return new Response(JSON.stringify(r.body), { status: r.status, headers: { "Content-Type": "application/json" } });
      },
    },
  });
  return { store: supabaseAutomationStore(client), calls };
}
const duplicate: Reply = { status: 409, body: { code: "23505", message: "duplicate key" } };

test("Übernahme: ein einziges bedingtes UPDATE, ohne Treffer null", async () => {
  const { store, calls } = setup([{ status: 200, body: [] }]);
  assert.equal(await store.claimRun("r1", "l2", "2026-12-17T10:02:00.000Z", "2026-12-17T10:00:00.000Z"), null);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].method, "PATCH");
  assert.equal(calls[0].url.searchParams.get("id"), "eq.r1");
  assert.equal(calls[0].url.searchParams.get("or"), "(status.eq.fehler,and(status.eq.laeuft,lease_until.lt.2026-12-17T10:00:00.000Z))");
});

test("Speichern nur mit eigenem Lease, ohne Treffer false", async () => {
  const { store, calls } = setup([{ status: 200, body: [] }, { status: 200, body: [{ id: "r1" }] }]);
  assert.equal(await store.saveRun("r1", "l1", { steps: [] }), false);
  assert.equal(await store.saveRun("r1", "l1", { steps: [] }), true);
  assert.equal(calls[0].url.searchParams.get("lease_id"), "eq.l1");
  assert.equal(calls[0].url.searchParams.get("id"), "eq.r1");
});

test("Doppelter Datensatz: bestehende Zeile des Laufs, doppelter Schlüssel: null", async () => {
  const { store, calls } = setup([duplicate, { status: 200, body: { id: "c1" } }, duplicate]);
  const row = { run_id: "r1", customer_id: "k1", title: "T", body: "B", template_version: "1", created_by: "u1" };
  assert.equal(await store.insertContract(row), "c1");
  assert.equal(calls[1].url.searchParams.get("run_id"), "eq.r1");
  const run = { automation_key: "a", title: "T", input: {}, input_hash: "h", steps: [], started_by: "u1", started_by_name: "A", idempotency_key: "k", lease_id: "l", lease_until: "x" };
  assert.equal(await store.insertRun(run), null);
});

test("Andere Datenbankfehler werden geworfen", async () => {
  const { store } = setup([{ status: 400, body: { code: "23503", message: "foreign key" } }]);
  await assert.rejects(store.insertContract({ run_id: "r1", customer_id: "k1", title: "T", body: "B", template_version: "1", created_by: "u1" }), /foreign key/);
});
