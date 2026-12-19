import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { MAX_ERROR } from "./errors";
import { findAutomation } from "./registry";

const raw = readFileSync(new URL("../../../supabase/migrations/20261217000001_automations.sql", import.meta.url), "utf8");
const sql = raw.replace(/--.*$/gm, "");
const TABLES = ["hub_automation_runs", "hub_customers", "hub_contracts"];

test("Migration Automationen: jede Tabelle mit RLS, revoke und Rechten nur für service_role", () => {
  for (const t of TABLES) {
    assert.match(sql, new RegExp(`create table if not exists ${t} \\(`), t);
    assert.match(sql, new RegExp(`alter table ${t} enable row level security;`), t);
    assert.match(sql, new RegExp(`revoke all on table ${t} from anon, authenticated;`), t);
    assert.match(sql, new RegExp(`grant select, insert, update, delete on table ${t} to service_role;`), t);
  }
  assert.equal((sql.match(/create table/gi) ?? []).length, TABLES.length);
  assert.ok(!/GRANT[^;]*TO[^;]*(anon|authenticated|PUBLIC)/i.test(sql));
  assert.ok(!/create policy/i.test(sql));
});

test("Migration Automationen: additiv, mehrfach ausführbar, ohne Bezug zu Produkten oder Ideen", () => {
  assert.ok(!/\bDROP\b/i.test(sql), "DROP ausserhalb von Kommentaren");
  assert.deepEqual(sql.match(/create (table|unique index|index)\s+(?!if not exists)/gi) ?? [], []);
  assert.match(sql, /SET lock_timeout = '3s'/);
  assert.match(sql, /NOTIFY pgrst, 'reload schema'/);
  assert.ok(!/hub_product|hub_idea/i.test(sql));
});

test("Migration Automationen: Schutz vor doppelten Läufen und Datensätzen", () => {
  assert.match(sql, /idempotency_key uuid not null unique/);
  assert.equal((sql.match(/run_id uuid unique references hub_automation_runs\(id\) on delete set null/g) ?? []).length, 2);
  assert.match(sql, /check \(status in \('entwurf'\)\)/);
});

/** Obergrenze von char_length einer Spalte. */
function limit(table: string, column: string): number {
  const body = sql.split(`create table if not exists ${table} (`)[1]?.split("\n);")[0] ?? "";
  const m = new RegExp(`^\\s*${column} text.*char_length\\(${column}\\) (?:<=|between 1 and) (\\d+)`, "m").exec(body);
  assert.ok(m, `${table}.${column} ohne Längengrenze`);
  return Number(m[1]);
}

test("Migration Automationen: Längen passen zu den Feldern im Katalog", () => {
  const max = (key: string, field: string) => findAutomation(key)?.fields.find((f) => f.key === field)?.max ?? Number.NaN;
  const columns = { name: "name", contactName: "contact_name", email: "email", phone: "phone", address: "address", notes: "notes" };
  for (const [field, column] of Object.entries(columns)) assert.equal(limit("hub_customers", column), max("neuer-kunde", field), column);
  assert.ok(limit("hub_contracts", "title") >= max("neuer-vertrag", "title"));
  assert.equal(limit("hub_automation_runs", "error"), MAX_ERROR);
  // MAX_TITLE und MAX_NAME in runner.ts.
  assert.equal(limit("hub_automation_runs", "title"), 160);
  assert.equal(limit("hub_automation_runs", "started_by_name"), 80);
});

test("Migration Automationen: Fremdschlüssel nur auf bestehende Tabellen", () => {
  const dir = new URL("../../../supabase/migrations/", import.meta.url);
  const all = readdirSync(dir).filter((f) => f.endsWith(".sql")).map((f) => readFileSync(new URL(f, dir), "utf8")).join("\n");
  const targets = Array.from(new Set(Array.from(sql.matchAll(/references ([\w.]+)\(id\)/g), (m) => m[1])));
  assert.deepEqual([...targets].sort(), ["auth.users", "hub_automation_runs", "hub_customers", "organizations"]);
  for (const t of targets) if (t !== "auth.users") assert.match(all, new RegExp(`create table (if not exists )?${t}\\b`, "i"), t);
});
