import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (name: string) => readFileSync(new URL(`../../../supabase/migrations/${name}`, import.meta.url), "utf8");
const raw = read("20261214000001_ideas.sql");
const sql = raw.replace(/--.*$/gm, "");
const TABLES = [
  "hub_idea_settings",
  "hub_idea_runs",
  "hub_idea_signals",
  "hub_ideas",
  "hub_idea_evidence",
  "hub_idea_ratings",
  "hub_idea_plans",
  "hub_idea_ai_calls",
];
const SIG = "public.hub_idea_reserve(text, text, numeric, uuid, uuid)";

test("Migration Ideen: jede Tabelle mit RLS, revoke und Rechten nur für service_role", () => {
  for (const t of TABLES) {
    assert.match(sql, new RegExp(`create table if not exists ${t} \\(`), t);
    assert.match(sql, new RegExp(`alter table ${t} enable row level security;`), t);
    assert.match(sql, new RegExp(`revoke all on table ${t} from anon, authenticated;`), t);
    assert.match(sql, new RegExp(`grant select, insert, update, delete on table ${t} to service_role;`), t);
  }
});

test("Migration Ideen: keine Rechte für anon, authenticated oder PUBLIC", () => {
  assert.ok(!/GRANT[^;]*TO[^;]*(anon|authenticated|PUBLIC)/i.test(sql));
  assert.ok(!/create policy/i.test(sql));
});

test("Migration Ideen: RPC nur für service_role, mit Lock und festem search_path", () => {
  assert.ok(sql.includes(`REVOKE ALL ON FUNCTION ${SIG} FROM PUBLIC, anon, authenticated;`));
  assert.ok(sql.includes(`GRANT EXECUTE ON FUNCTION ${SIG} TO service_role;`));
  assert.match(sql, /pg_advisory_xact_lock\(hashtext\('hub_idea_budget'\)\)/);
  assert.match(sql, /SET search_path = ''/);
  assert.match(sql, /'kein_budget'/);
  assert.match(sql, /'monatsbudget'/);
  assert.match(sql, /Europe\/Zurich/);
});

test("Migration Ideen: Ausarbeitung anfordern atomar, nur service_role", () => {
  const sig = "public.hub_idea_request_elaboration(uuid, uuid)";
  assert.ok(sql.includes(`REVOKE ALL ON FUNCTION ${sig} FROM PUBLIC, anon, authenticated;`));
  assert.ok(sql.includes(`GRANT EXECUTE ON FUNCTION ${sig} TO service_role;`));
  assert.match(sql, /WHERE id = p_idea_id AND status = 'bereit_zur_ausarbeitung'/);
  // Jede neue Funktion mit festem search_path.
  assert.equal((sql.match(/CREATE OR REPLACE FUNCTION/g) ?? []).length, (sql.match(/SET search_path = ''/g) ?? []).length);
});

test("Migration Ideen: keine Autor- oder Benutzernamen-Spalten, keine Erweiterung", () => {
  assert.ok(!/\b(author|username|user_name|owner_name)\b/i.test(sql));
  assert.ok(!/create extension/i.test(sql));
  assert.ok(!/cron\.schedule/i.test(sql));
});

test("Migration Ideen: mehrfach ausführbar, Rückbau nur als Kommentar", () => {
  assert.ok(!/\bDROP\b/i.test(sql), "DROP ausserhalb von Kommentaren");
  assert.ok(raw.includes("DROP FUNCTION IF EXISTS public.hub_idea_reserve"), "Rückbau dokumentiert");
  const creates = sql.match(/create (table|unique index|index)\s+(?!if not exists)/gi) ?? [];
  assert.deepEqual(creates, []);
  assert.ok(!/CREATE FUNCTION/i.test(sql.replace(/CREATE OR REPLACE FUNCTION/gi, "")));
  assert.match(sql, /on conflict \(id\) do nothing/);
  assert.match(sql, /SET lock_timeout = '3s'/);
});

test("Migration Ideen: Budget-Default NULL, auto_elaborate aus", () => {
  assert.match(sql, /monthly_budget_usd numeric\(10,2\) check/);
  assert.ok(!/monthly_budget_usd[^,\n]*default/i.test(sql));
  assert.match(sql, /auto_elaborate boolean not null default false/);
});

test("Migration Ideen-Monitoring: Quelle ideen, Rechte und Kopf wie im Original", () => {
  const m = read("20261214000002_ideas_monitoring.sql").replace(/--.*$/gm, "");
  assert.match(m, /\('ideen',\s+'public\.hub_idea_ai_calls',\s+'COALESCE\(t\.cost_usd, t\.reserved_usd\)'\)/);
  assert.match(m, /SECURITY DEFINER SET search_path = pg_catalog, pg_temp/);
  assert.match(m, /RETURNS TABLE \(source text, day date, cost_usd numeric, calls bigint\)/);
  assert.ok(m.includes("REVOKE ALL ON FUNCTION public.monitoring_ai_costs(timestamptz) FROM PUBLIC, anon, authenticated;"));
  assert.ok(m.includes("GRANT EXECUTE ON FUNCTION public.monitoring_ai_costs(timestamptz) TO service_role;"));
  assert.ok(!/CREATE TABLE|CREATE EXTENSION|\bDROP\b/i.test(m));
  assert.match(m, /NOTIFY pgrst, 'reload schema'/);
  // Bestehende Quellen bleiben erhalten.
  for (const s of ["analyses", "chat", "norm_summaries", "kenndaten", "oereb_ocr"]) assert.ok(m.includes(`('${s}',`), s);
});
