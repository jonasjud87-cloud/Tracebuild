/**
 * Zweite Prüfung (Tester): Folgen der Nachbesserung. Ohne Netz: Supabase-Client mit eigener fetch-Attrappe.
 * Je Befund ein Test; alle müssen grün bleiben.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import type Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@supabase/supabase-js";
import { advanceElaboration, researchInputTokens } from "./elaborate";
import { fakeStore } from "./fake-store";
import { callIdeaModel, type Ledger, type ModelClient } from "./model";
import { reserveFor, SEARCH_INPUT_TOKENS } from "./pricing";
import { advanceRun, startRun, type RunDeps } from "./run";
import type { NormalizedSignal } from "./sources/collect";
import { supabaseIdeaStore } from "./store";

const NOW = Date.parse("2026-12-14T04:30:00Z");

const msg = (stop: string, content: unknown[], input = 2_000, output = 500): Anthropic.Message =>
  ({ id: "m", type: "message", role: "assistant", model: "x", content, stop_reason: stop, stop_sequence: null, stop_details: null, container: null, usage: { input_tokens: input, output_tokens: output } }) as unknown as Anthropic.Message;
const text = (v: unknown) => [{ type: "text", text: typeof v === "string" ? v : JSON.stringify(v), citations: null }];
const hit = { type: "web_search_tool_result", tool_use_id: "s1", caller: { type: "direct" }, content: [{ type: "web_search_result", url: "https://anbieter.ch/", title: "A", encrypted_content: "x", page_age: null }] };

function model(create: (body: Anthropic.MessageCreateParamsNonStreaming, call: number) => Anthropic.Message) {
  const reserved: number[] = [];
  let calls = 0;
  const client: ModelClient = { messages: { create: async (body) => create(body, calls++) } };
  const ledger: Ledger = {
    async reserve(a) {
      reserved.push(a.reserveUsd);
      return { ok: true, callId: "c" };
    },
    async settle() {},
  };
  return { deps: { client, ledger, nowMs: () => NOW }, reserved, calls: () => calls };
}

function ready(fs: ReturnType<typeof fakeStore>) {
  fs.db.ideas.push({ id: "i1", title: "Idee", summary: "S", target_group: "Z", why_now: "W", segment: "b2b", region: "ch", status: "bereit_zur_ausarbeitung", round: 1, mentions: 0, revived_at: null, created_at: "" });
}

const synth = (n: number) => ({
  ideas: Array.from({ length: n }, (_, i) => ({ title: `Werkzeug${i} Branche${i} Aufgabe${i}`, summary: "S", target_group: "Z", segment: "b2b", region: "ch", why_now: "W", signal_ids: ["s1"], existing_ref: null, ai: { problem: 5, markt: 5, machbarkeit: 5, begruendung: "" } })),
});

function runDeps(fs: ReturnType<typeof fakeStore>, ideas: unknown): RunDeps {
  const m = model((body) => {
    const schema = JSON.stringify(body.output_config?.format ?? {});
    if (schema.includes('"keep"')) return msg("end_turn", text({ keep: [{ id: "s1", reason: "ok" }] }));
    if (schema.includes('"ideas"')) return msg("end_turn", text(ideas));
    return msg("end_turn", [hit]);
  });
  let l = 0;
  return { store: fs.store, model: m.deps, sources: { fetchFn: async () => new Response("{}"), now: () => new Date(NOW), env: {} }, nowMs: () => NOW, newId: () => `l${l++}` };
}

test("Fortsetzung: Reserve deckt auch den letzten, noch nicht verrechneten Suchtreffer", async () => {
  // pause_turn direkt nach einer Suche: Die Usage kennt nur den Prompt, der Treffer geht aber bei der Fortsetzung mit.
  const m = model((_b, i) => (i === 0 ? msg("pause_turn", [hit]) : msg("end_turn", text("ok"))));
  await callIdeaModel(m.deps, { kind: "recherche", model: "claude-sonnet-5-5", runId: null, ideaId: "i1", system: "S", user: "U", effort: "medium", maxTokens: 8_000, timeoutMs: 120_000, estInputTokens: 2_000, maxSearches: 4, deadline: NOW + 270_000 });
  const needed = reserveFor("claude-sonnet-5-5", { estInputTokens: 2_000 + 500 + SEARCH_INPUT_TOKENS, maxTokens: 8_000, maxSearches: 4 });
  assert.ok(m.reserved[1] >= needed, `Reserve ${m.reserved[1]} USD < nötig ${needed} USD`);
});

test("Ausarbeitung: vorübergehender API-Fehler nach pause_turn behält den bezahlten Teil", async () => {
  const fs = fakeStore();
  ready(fs);
  await fs.store.requestElaboration("i1", "u1");
  const m = model((_b, i) => {
    if (i === 0) return msg("pause_turn", [hit]);
    throw Object.assign(new Error("overloaded"), { status: 529 });
  });
  const r = await advanceElaboration({ store: fs.store, model: m.deps, nowMs: () => NOW, newId: () => "l" }, "i1", NOW + 270_000);
  assert.equal(r.status, "retry");
  assert.ok(fs.db.plans[0].research_partial);
});

test("Ausarbeitung: 429, 5xx und Netzfehler behalten den bezahlten Teil, 400 verwirft ihn; höchstens 2 Versuche", async () => {
  const cases: [string, Error, boolean][] = [
    ["429", Object.assign(new Error("rate limit"), { status: 429 }), true],
    ["500", Object.assign(new Error("intern"), { status: 500 }), true],
    ["Netz", new Error("Connection error."), true],
    ["Timeout", new Error("Request timed out."), true],
    ["400", Object.assign(new Error("invalid request"), { status: 400 }), false],
  ];
  for (const [name, error, kept] of cases) {
    const fs = fakeStore();
    ready(fs);
    await fs.store.requestElaboration("i1", "u1");
    const m = model((_b, i) => {
      if (i === 0) return msg("pause_turn", [hit]);
      throw error;
    });
    const deps = { store: fs.store, model: m.deps, nowMs: () => NOW, newId: () => "l" };
    assert.equal((await advanceElaboration(deps, "i1", NOW + 270_000)).status, "retry", name);
    assert.equal(fs.db.plans[0].research_partial !== null, kept, name);
    assert.equal((await advanceElaboration(deps, "i1", NOW + 270_000)).status, "failed", name);
    assert.equal((await advanceElaboration(deps, "i1", NOW + 270_000)).status, "busy", name);
    assert.equal(m.calls(), 3, name);
  }
});

test("Ausarbeitung: Ablehnung nach pause_turn verwirft den Teil", async () => {
  const fs = fakeStore();
  ready(fs);
  await fs.store.requestElaboration("i1", "u1");
  const m = model((_b, i) => msg(i === 0 ? "pause_turn" : "refusal", [hit]));
  assert.equal((await advanceElaboration({ store: fs.store, model: m.deps, nowMs: () => NOW, newId: () => "l" }, "i1", NOW + 270_000)).status, "retry");
  assert.equal(fs.db.plans[0].research_partial, null);
});

test("Ausarbeitung: dauernde Pausen enden nach begrenzt vielen Aufrufen in «fehler»", async () => {
  const fs = fakeStore();
  ready(fs);
  await fs.store.requestElaboration("i1", "u1");
  let t = NOW;
  const m = model(() => {
    t += 220_000; // jeder Aufruf frisst die Frist auf
    return msg("pause_turn", [hit]);
  });
  const deps = { store: fs.store, model: { ...m.deps, nowMs: () => t }, nowMs: () => t, newId: () => "l" };
  let status = "";
  let nudges = 0;
  while (status !== "failed" && nudges < 50) {
    status = (await advanceElaboration(deps, "i1", t + 270_000)).status;
    nudges++;
  }
  assert.equal(status, "failed");
  assert.equal(m.calls(), 8, "2 Versuche zu je 1 + 3 Pausen");
  assert.equal(fs.db.ideas[0].status, "bereit_zur_ausarbeitung");
});

test("Wochenregel: Abbruch mitten im Speichern und Wiederholung ergeben höchstens 10 Ideen", async () => {
  const fs = fakeStore();
  const orig = fs.store.createIdea.bind(fs.store);
  let left = 7;
  fs.store.createIdea = async (...a) => {
    if (left-- === 0) throw new Error("DB weg");
    return orig(...a);
  };
  const first = await startRun({ store: fs.store, nowMs: () => NOW }, "cron", null);
  assert.ok(first.ok);
  assert.equal((await advanceRun(runDeps(fs, synth(10)), first.runId, NOW + 270_000)).status, "error");
  assert.equal(fs.db.ideas.length, 7);
  const second = await startRun({ store: fs.store, nowMs: () => NOW }, "manuell", "u1");
  assert.ok(second.ok);
  const other = { ideas: synth(10).ideas.map((x, i) => ({ ...x, title: `Plattform${i} Gebiet${i} Nutzen${i}` })) };
  await advanceRun(runDeps(fs, other), second.runId, NOW + 270_000);
  assert.ok(fs.db.ideas.length <= 10, `${fs.db.ideas.length} Ideen in einer Woche`);
  assert.equal(fs.db.ideas.length, 10, "der Rest wird aufgefüllt");
});

test("Wochenregel: volle Woche nach Abbruch schliesst ohne Modellaufruf als erfolgreiche Runde ab", async () => {
  const fs = fakeStore();
  const first = await startRun({ store: fs.store, nowMs: () => NOW }, "cron", null);
  assert.ok(first.ok);
  await advanceRun(runDeps(fs, synth(10)), first.runId, NOW + 270_000);
  assert.equal(fs.db.ideas.length, 10);
  Object.assign(fs.db.runs[0], { status: "fehler" }); // Abbruch nach der letzten Idee
  const second = await startRun({ store: fs.store, nowMs: () => NOW }, "manuell", "u1");
  assert.ok(second.ok);
  const deps = runDeps(fs, synth(10));
  deps.model.client.messages.create = async () => assert.fail("kein Modellaufruf erwartet");
  assert.deepEqual(await advanceRun(deps, second.runId, NOW + 270_000), { status: "done", note: null });
  assert.equal((await startRun({ store: fs.store, nowMs: () => NOW }, "manuell", "u1")).ok, false);
});

test("Wochenregel: Ideen der Vorwoche zählen nicht", async () => {
  const fs = fakeStore();
  const first = await startRun({ store: fs.store, nowMs: () => NOW - 7 * 86_400_000 }, "cron", null);
  assert.ok(first.ok);
  await advanceRun(runDeps(fs, synth(10)), first.runId, NOW + 270_000);
  assert.equal(await fs.store.countWeekIdeas("2026-12-07"), 10);
  assert.equal(await fs.store.countWeekIdeas("2026-12-14"), 0);
});

test("Wochenregel: Lauf ohne eine einzige Idee gilt nicht als erfolgreiche Runde", async () => {
  const fs = fakeStore();
  const first = await startRun({ store: fs.store, nowMs: () => NOW }, "cron", null);
  assert.ok(first.ok);
  await advanceRun(runDeps(fs, { ideas: [] }), first.runId, NOW + 270_000);
  assert.equal(fs.db.ideas.length, 0);
  assert.equal(fs.db.runs[0].note, "keine_ideen");
  assert.equal((await startRun({ store: fs.store, nowMs: () => NOW }, "manuell", "u1")).ok, true);
});

test("Store: Abfrage bekannter Signale bleibt unter 8 KB URL", async () => {
  let longest = 0;
  const client = createClient("https://test.supabase.co", "key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (input) => {
        longest = Math.max(longest, String(input instanceof Request ? input.url : input).length);
        return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
      },
    },
  });
  // 50 Google-News-Links (Annahme: rund 250 Zeichen) und 50 gewöhnliche Artikel-Links (rund 80 Zeichen).
  const signals: NormalizedSignal[] = Array.from({ length: 100 }, (_, i) => {
    const urlKey = `beispiel.ch/${String(i).padStart(3, "0")}${"a".repeat(i < 50 ? 235 : 65)}`;
    return { source: "gnews", url: `https://${urlKey}`, urlKey, title: "T", snippet: null, points: null, comments: null, publishedAt: null };
  });
  await supabaseIdeaStore(client).saveSignals("r1", signals, new Date(NOW).toISOString());
  assert.ok(longest > 0);
  assert.ok(longest <= 8_000, `URL ${longest} Zeichen`);
});

test("Store: Wochenideen zählen neue und wiederbelebte, fehlende Anzahl wirft", async () => {
  const urls: string[] = [];
  const store = (range: string | null) =>
    supabaseIdeaStore(
      createClient("https://test.supabase.co", "key", {
        auth: { persistSession: false, autoRefreshToken: false },
        global: {
          fetch: async (input) => {
            const url = decodeURIComponent(String(input instanceof Request ? input.url : input));
            urls.push(url);
            if (url.includes("hub_idea_runs")) return new Response(JSON.stringify([{ id: "r1", created_at: "2026-12-14T04:30:00Z" }, { id: "r2", created_at: "2026-12-15T04:30:00Z" }]), { status: 200 });
            return new Response(null, { status: 200, headers: range ? { "content-range": range } : {} });
          },
        },
      }),
    );
  assert.equal(await store("*/4").countWeekIdeas("2026-12-14"), 8);
  assert.ok(urls.some((u) => u.includes("first_run_id=in.(r1,r2)")));
  assert.ok(urls.some((u) => u.includes("last_run_id=in.(r1,r2)") && u.includes("revived_at=gte.2026-12-14T04:30:00Z")));
  await assert.rejects(store(null).countWeekIdeas("2026-12-14"), /Wochenideen/);
});

test("Fortsetzung: Reserve deckt den schlimmsten Fall, auch bei der zweiten Fortsetzung", async () => {
  // Jeder Aufruf schöpft alle Suchen und den ganzen Output aus; die Usage meldet absichtlich fast keinen Input.
  const m = model((_b, i) => (i < 2 ? msg("pause_turn", [hit], 1, 8_000) : msg("end_turn", text("ok"))));
  await callIdeaModel(m.deps, { kind: "recherche", model: "claude-sonnet-5-5", runId: null, ideaId: "i1", system: "S", user: "U", effort: "medium", maxTokens: 8_000, timeoutMs: 120_000, estInputTokens: 2_000, maxSearches: 4, deadline: NOW + 270_000 });
  assert.equal(m.reserved.length, 3);
  m.reserved.forEach((r, i) => {
    const context = 2_000 + i * (4 * SEARCH_INPUT_TOKENS + 8_000);
    assert.ok(r >= reserveFor("claude-sonnet-5-5", { estInputTokens: context, maxTokens: 8_000, maxSearches: 4 }), `Aufruf ${i + 1}: ${r} USD`);
  });
});

test("Store: Wochenideen summieren über mehrere Blöcke, jeder Lauf genau einmal abgefragt", async () => {
  const runs = Array.from({ length: 200 }, (_, i) => ({ id: `11111111-1111-4111-8111-${String(i).padStart(12, "0")}`, created_at: "2026-12-14T04:30:00Z" }));
  const asked: string[] = [];
  const client = createClient("https://test.supabase.co", "key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (input) => {
        const params = new URL(String(input instanceof Request ? input.url : input)).searchParams;
        const first = params.get("first_run_id");
        if (!first && !params.get("last_run_id")) return new Response(JSON.stringify(runs), { status: 200 });
        const ids = first ? first.slice(4, -1).split(",") : [];
        asked.push(...ids);
        // Je Lauf eine neue Idee, keine wiederbelebte.
        return new Response(null, { status: 200, headers: { "content-range": `*/${ids.length}` } });
      },
    },
  });
  assert.equal(await supabaseIdeaStore(client).countWeekIdeas("2026-12-14"), 200);
  assert.deepEqual(asked.sort(), runs.map((r) => r.id));
});

test("Späteres Fortsetzen: je gespeichertem Suchtreffer zählen mindestens SEARCH_INPUT_TOKENS", () => {
  const start = researchInputTokens("s", "u", []);
  assert.ok(start < SEARCH_INPUT_TOKENS, "ohne Teilergebnis kein Aufschlag");
  assert.ok(researchInputTokens("s", "u", [hit, ...text("Notiz"), hit, hit, hit]) >= start + 4 * SEARCH_INPUT_TOKENS);
  const gross = { ...hit, content: "x".repeat(SEARCH_INPUT_TOKENS * 6) };
  assert.ok(researchInputTokens("s", "u", [gross]) >= SEARCH_INPUT_TOKENS * 2, "grosse Treffer zählen nach Zeichen");
});
