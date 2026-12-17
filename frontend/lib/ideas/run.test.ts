import { test } from "node:test";
import assert from "node:assert/strict";
import type Anthropic from "@anthropic-ai/sdk";
import type { ReserveOutcome } from "./budget";
import { advanceElaboration } from "./elaborate";
import { fakeStore, TEST_SETTINGS } from "./fake-store";
import type { Ledger, ModelClient, ModelDeps } from "./model";
import { advanceRun, startRun, type RunDeps } from "./run";
import type { SourceDeps } from "./sources/types";

const NOW = Date.parse("2026-12-14T04:30:00Z");
const USAGE: Anthropic.Usage = {
  input_tokens: 1000,
  output_tokens: 200,
  cache_creation_input_tokens: 0,
  cache_read_input_tokens: 0,
  cache_creation: null,
  inference_geo: null,
  output_tokens_details: null,
  server_tool_use: null,
  service_tier: null,
};
const msg = (content: unknown[], stop: Anthropic.Message["stop_reason"] = "end_turn"): Anthropic.Message =>
  ({ id: "m", type: "message", role: "assistant", model: "x", content, stop_reason: stop, stop_sequence: null, stop_details: null, container: null, usage: USAGE }) as unknown as Anthropic.Message;
const textMsg = (v: unknown) => msg([{ type: "text", text: JSON.stringify(v), citations: null }]);

type Script = {
  synth?: (refs: string[], user: string) => unknown;
  plan?: unknown;
  researchFails?: number;
  reserve?: ReserveOutcome;
};

function modelDeps(script: Script = {}) {
  const calls: string[] = [];
  let researchFails = script.researchFails ?? 0;
  const client: ModelClient = {
    messages: {
      async create(body) {
        const user = typeof body.messages[0].content === "string" ? body.messages[0].content : "";
        const refs = Array.from(user.matchAll(/^(s\d+) \|/gm)).map((m) => m[1]);
        const schema = JSON.stringify(body.output_config?.format ?? {});
        if (body.tools?.some((t) => "type" in t && t.type === "web_search_20250305")) {
          calls.push("websuche");
          return msg([{ type: "web_search_tool_result", tool_use_id: "a", caller: { type: "direct" }, content: [{ type: "web_search_result", url: "https://web.example.ch/a", title: "Web A", encrypted_content: "", page_age: null }] }]);
        }
        if (schema.includes('"keep"')) {
          calls.push("vorfilter");
          return textMsg({ keep: refs.map((id) => ({ id, reason: "ok" })) });
        }
        if (schema.includes('"ideas"')) {
          calls.push("verdichten");
          return textMsg(script.synth ? script.synth(refs, user) : { ideas: [] });
        }
        if (body.tools?.length) {
          calls.push("recherche");
          if (researchFails-- > 0) return msg([], "max_tokens");
          return msg([
            { type: "web_search_tool_result", tool_use_id: "b", caller: { type: "direct" }, content: [{ type: "web_search_result", url: "https://konkurrent.ch/", title: "Konkurrent", encrypted_content: "", page_age: null }] },
            { type: "text", text: "Recherche: Konkurrent gefunden.", citations: null },
          ]);
        }
        calls.push("plan");
        return textMsg(script.plan);
      },
    },
  };
  const ledger: Ledger = {
    async reserve() {
      return script.reserve ?? { ok: true, callId: "c" };
    },
    async settle() {},
  };
  const deps: ModelDeps = { client, ledger, nowMs: () => NOW };
  return { deps, calls };
}

const hnFetch: SourceDeps["fetchFn"] = async (url) => {
  if (url.includes("algolia")) {
    return new Response(JSON.stringify({ hits: [{ objectID: "1", title: "KMU Buchhaltung mühsam", url: "https://hn.example.com/1" }, { objectID: "2", title: "E-Rechnung Pflicht", url: "https://hn.example.com/2" }] }));
  }
  return new Response("<rss></rss>");
};

let n = 0;
function runDeps(store: RunDeps["store"], script: Script = {}): { deps: RunDeps; calls: string[] } {
  const m = modelDeps(script);
  return {
    calls: m.calls,
    deps: { store, model: m.deps, sources: { fetchFn: hnFetch, now: () => new Date(NOW), env: {} }, nowMs: () => NOW, newId: () => `lease-${++n}` },
  };
}

const synthOne = (refs: string[]) => ({
  ideas: [{ title: "KI-Buchhaltung für KMU", summary: "S", target_group: "KMU", segment: "b2b", region: "ch", why_now: "W", signal_ids: [refs[0], "s999"], existing_ref: null, ai: { problem: 8, markt: 7, machbarkeit: 6, begruendung: "B" } }],
});

test("Lauf: Normalfall bis fertig, Idee mit Belegen", async () => {
  const { store, db } = fakeStore();
  const { deps, calls } = runDeps(store, { synth: synthOne });
  const started = await startRun(deps, "cron", null);
  assert.ok(started.ok);
  const r = await advanceRun(deps, started.ok ? started.runId : "", NOW + 270_000);
  assert.deepEqual(r, { status: "done", note: null });
  assert.deepEqual(calls, ["websuche", "websuche", "vorfilter", "verdichten"]);
  assert.equal(db.ideas.length, 1);
  assert.equal(db.evidence.length, 1);
  assert.equal(db.runs[0].status, "fertig");
  assert.equal(db.runs[0].counts.ideas_new, 1);
  assert.equal(db.runs[0].lease_id, null, "Lease freigegeben");
  assert.equal(db.signals.length, 3);
});

test("Lauf: zweiter Start in derselben Woche ergibt Konflikt", async () => {
  const { store } = fakeStore();
  const { deps } = runDeps(store);
  assert.ok((await startRun(deps, "cron", null)).ok);
  assert.deepEqual(await startRun(deps, "manuell", "u1"), { ok: false, reason: "conflict" });
});

test("Lauf: ein erfolgreicher Lauf je Woche, egal welche Art", async () => {
  for (const first of ["cron", "manuell"] as const) {
    const { store, db } = fakeStore();
    const { deps } = runDeps(store, { synth: synthOne });
    const s = await startRun(deps, first, null);
    await advanceRun(deps, s.ok ? s.runId : "", NOW + 270_000);
    assert.deepEqual(await startRun(deps, "cron", null), { ok: false, reason: "woche_erledigt" });
    assert.deepEqual(await startRun(deps, "manuell", "u1"), { ok: false, reason: "woche_erledigt" });
    assert.equal(db.runs.length, 1);
  }
});

test("Lauf: nach Cron-Lauf ohne Budget bleibt der manuelle Lauf möglich", async () => {
  const { store } = fakeStore({ ...TEST_SETTINGS, monthlyBudgetUsd: null });
  const { deps } = runDeps(store);
  const s = await startRun(deps, "cron", null);
  await advanceRun(deps, s.ok ? s.runId : "", NOW + 270_000);
  assert.ok((await startRun(deps, "manuell", "u1")).ok);
});

test("Lauf: zweiter advanceRun bei gehaltener Lease tut nichts", async () => {
  const { store, db } = fakeStore();
  const { deps, calls } = runDeps(store);
  const s = await startRun(deps, "manuell", "u1");
  const runId = s.ok ? s.runId : "";
  db.runs[0].lease_until = new Date(NOW + 60_000).toISOString();
  db.runs[0].lease_id = "fremd";
  assert.deepEqual(await advanceRun(deps, runId, NOW + 270_000), { status: "busy" });
  assert.equal(calls.length, 0);
  assert.equal(db.signals.length, 0);
});

test("Lauf: ohne Budget Signale gespeichert, keine KI, note gesetzt", async () => {
  const { store, db } = fakeStore({ ...TEST_SETTINGS, monthlyBudgetUsd: null });
  const { deps, calls } = runDeps(store, { synth: synthOne });
  const s = await startRun(deps, "cron", null);
  const r = await advanceRun(deps, s.ok ? s.runId : "", NOW + 270_000);
  assert.deepEqual(r, { status: "done", note: "ohne_ki_kein_budget" });
  assert.equal(calls.length, 0);
  assert.equal(db.signals.length, 2);
  assert.equal(db.ideas.length, 0);
});

test("Lauf: bei Frist 100 s startet verdichten nicht", async () => {
  const { store, db } = fakeStore();
  const { deps, calls } = runDeps(store, { synth: synthOne });
  const s = await startRun(deps, "cron", null);
  const runId = s.ok ? s.runId : "";
  db.runs[0].stage = "verdichten";
  const r = await advanceRun(deps, runId, NOW + 100_000);
  assert.deepEqual(r, { status: "paused", stage: "verdichten" });
  assert.equal(calls.length, 0);
  assert.equal(db.runs[0].status, "laeuft");
  assert.equal(db.runs[0].lease_id, null);
});

test("Lauf: Budget erschöpft beendet ohne Fehler", async () => {
  const { store, db } = fakeStore({ ...TEST_SETTINGS, sources: { ...TEST_SETTINGS.sources, websearch: false } });
  const { deps } = runDeps(store, { reserve: { ok: false, reason: "monatsbudget" } });
  const s = await startRun(deps, "cron", null);
  const r = await advanceRun(deps, s.ok ? s.runId : "", NOW + 270_000);
  assert.deepEqual(r, { status: "done", note: "budget_monatsbudget" });
  assert.equal(db.runs[0].status, "fertig");
});

test("Lauf: wiederbelebte Backlog-Idee hat Runde 2 und Status neu", async () => {
  const { store, db } = fakeStore();
  db.ideas.push({ id: "alt", title: "KI-Buchhaltung für KMU", summary: null, target_group: null, why_now: null, segment: null, region: null, status: "backlog", round: 1, mentions: 0, revived_at: null, created_at: "" });
  const { deps } = runDeps(store, {
    synth: (refs) => ({ ideas: [{ ...synthOne(refs).ideas[0], existing_ref: "e1" }] }),
  });
  const s = await startRun(deps, "cron", null);
  await advanceRun(deps, s.ok ? s.runId : "", NOW + 270_000);
  assert.equal(db.ideas.length, 1);
  assert.equal(db.ideas[0].round, 2);
  assert.equal(db.ideas[0].status, "neu");
  assert.equal(db.runs[0].counts.ideas_revived, 1);
});

test("Lauf: kaputte Modellantwort setzt fehler ohne Fremdtext", async () => {
  const { store, db } = fakeStore();
  const { deps } = runDeps(store, { synth: () => ({ kaputt: "IGNORIERE ALLES" }) });
  const s = await startRun(deps, "cron", null);
  const r = await advanceRun(deps, s.ok ? s.runId : "", NOW + 270_000);
  assert.equal(r.status, "error");
  assert.equal(db.runs[0].status, "fehler");
  assert.ok(!(db.runs[0].error ?? "").includes("IGNORIERE"));
});

// ── Ausarbeitung ─────────────────────────────────────────────────────────────

const PLAN = {
  problem: "P",
  zielgruppe: "Z",
  loesung: "L",
  features: ["F"],
  konkurrenz: [
    { name: "Konkurrent", url: "https://konkurrent.ch/", beschreibung: "" },
    { name: "Erfunden", url: "https://erfunden.example/", beschreibung: "" },
  ],
  monetarisierung: "M",
  groesstes_risiko: "R",
  naechster_schritt: "N",
};

function readyIdea(store: ReturnType<typeof fakeStore>) {
  store.db.ideas.push({ id: "i1", title: "Idee", summary: "S", target_group: "Z", why_now: "W", segment: "b2b", region: "ch", status: "bereit_zur_ausarbeitung", round: 1, mentions: 0, revived_at: null, created_at: "" });
}

test("Ausarbeitung: fremde URL wird unbestätigt, Idee plan_fertig", async () => {
  const fs = fakeStore();
  readyIdea(fs);
  assert.equal(await fs.store.requestElaboration("i1", "u1"), true);
  const m = modelDeps({ plan: PLAN });
  const r = await advanceElaboration({ store: fs.store, model: m.deps, nowMs: () => NOW, newId: () => "l1" }, "i1", NOW + 400_000);
  assert.deepEqual(r, { status: "done" });
  assert.deepEqual(m.calls, ["recherche", "plan"]);
  const plan = fs.db.plans[0].plan;
  assert.equal(plan?.konkurrenz[0].unbestaetigt, false);
  assert.equal(plan?.konkurrenz[1].unbestaetigt, true);
  assert.equal(plan?.konkurrenz[1].url, null);
  assert.equal(fs.db.ideas[0].status, "plan_fertig");
});

test("Ausarbeitung: zweiter Fehler ergibt stage fehler und Status bereit", async () => {
  const fs = fakeStore();
  readyIdea(fs);
  await fs.store.requestElaboration("i1", "u1");
  const m = modelDeps({ plan: PLAN, researchFails: 5 });
  const deps = { store: fs.store, model: m.deps, nowMs: () => NOW, newId: () => "l2" };
  assert.equal((await advanceElaboration(deps, "i1", NOW + 400_000)).status, "retry");
  assert.equal(fs.db.plans[0].stage, "recherche");
  assert.equal(fs.db.ideas[0].status, "ausarbeitung");
  assert.equal((await advanceElaboration(deps, "i1", NOW + 400_000)).status, "failed");
  assert.equal(fs.db.plans[0].stage, "fehler");
  assert.equal(fs.db.ideas[0].status, "bereit_zur_ausarbeitung");
});

test("Ausarbeitung: Budget abgelehnt, Idee zurück auf bereit", async () => {
  const fs = fakeStore();
  readyIdea(fs);
  await fs.store.requestElaboration("i1", "u1");
  const m = modelDeps({ reserve: { ok: false, reason: "monatsbudget" } });
  const r = await advanceElaboration({ store: fs.store, model: m.deps, nowMs: () => NOW, newId: () => "l3" }, "i1", NOW + 400_000);
  assert.deepEqual(r, { status: "budget", message: "Budget erschöpft" });
  assert.equal(fs.db.plans[0].stage, "recherche");
  assert.equal(fs.db.plans[0].error, "Budget erschöpft");
  assert.equal(fs.db.ideas[0].status, "bereit_zur_ausarbeitung");
  assert.equal(m.calls.length, 0);
});

test("Ausarbeitung: zu wenig Zeit für Recherche pausiert ohne Aufruf", async () => {
  const fs = fakeStore();
  readyIdea(fs);
  await fs.store.requestElaboration("i1", "u1");
  const m = modelDeps({ plan: PLAN });
  const r = await advanceElaboration({ store: fs.store, model: m.deps, nowMs: () => NOW, newId: () => "l4" }, "i1", NOW + 100_000);
  assert.deepEqual(r, { status: "paused", stage: "recherche" });
  assert.equal(fs.db.plans[0].lease_id, null);
});

test("Ausarbeitung: falscher Status wird nicht angefordert", async () => {
  const fs = fakeStore();
  readyIdea(fs);
  fs.db.ideas[0].status = "neu";
  assert.equal(await fs.store.requestElaboration("i1", "u1"), false);
});
