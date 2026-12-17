/**
 * Ergänzende Tests aus dem Review (Tester). Grenzen der Kostenkontrolle, Zeitzonen, Tick, Routing.
 * Die früheren `todo`-Befunde sind behoben und hier als echte Tests geführt.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import type Anthropic from "@anthropic-ai/sdk";
import type { ReserveOutcome } from "./budget";
import { advanceElaboration, researchTools, RESEARCH_MAX_SEARCHES, RESEARCH_MAX_TOKENS } from "./elaborate";
import { fakeStore } from "./fake-store";
import { callIdeaModel, MAX_CONTINUATIONS, type Ledger, type ModelClient, type ModelRequest, type SettlePatch } from "./model";
import { extractSearchResults, parsePlan } from "./parse";
import { callCost, reserveFor, SEARCH_INPUT_TOKENS } from "./pricing";
import { jokerAllowed } from "./ratings";
import { decideRoute } from "./routing";
import { validateSettings } from "./settings";
import { FALLBACK_SETTINGS } from "./store";
import { nextAction } from "./tick";
import { monthStartZurich, weekStartZurich, zurichMidnight } from "./time";
import { WEBSEARCH_MAX_USES } from "./sources/websearch";

// ── Hilfen ───────────────────────────────────────────────────────────────────

const USAGE: Anthropic.Usage = {
  input_tokens: 1000,
  output_tokens: 100,
  cache_creation_input_tokens: 0,
  cache_read_input_tokens: 0,
  cache_creation: null,
  inference_geo: null,
  output_tokens_details: null,
  server_tool_use: null,
  service_tier: null,
};

const msg = (stop: Anthropic.Message["stop_reason"], content: unknown[] = [{ type: "text", text: "ok", citations: null }]): Anthropic.Message =>
  ({ id: "m", type: "message", role: "assistant", model: "x", content, stop_reason: stop, stop_sequence: null, stop_details: null, container: null, usage: USAGE }) as unknown as Anthropic.Message;

function fakes(responses: Array<Anthropic.Message | Error>, opts: { reserve?: ReserveOutcome[]; clock?: () => number } = {}) {
  const calls: Array<{ maxRetries?: number } | undefined> = [];
  const reserved: number[] = [];
  const settled: SettlePatch[] = [];
  let i = 0;
  let n = 0;
  const client: ModelClient = {
    messages: {
      async create(_body, o) {
        calls.push(o);
        const r = responses[Math.min(i++, responses.length - 1)];
        if (r instanceof Error) throw r;
        return r;
      },
    },
  };
  const ledger: Ledger = {
    async reserve(a) {
      reserved.push(a.reserveUsd);
      return opts.reserve?.[n++] ?? { ok: true, callId: `c${++n}` };
    },
    async settle(_id, patch) {
      settled.push(patch);
    },
  };
  return { deps: { client, ledger, nowMs: opts.clock ?? (() => 0) }, calls, reserved, settled };
}

const REQ: ModelRequest = {
  kind: "recherche",
  model: "claude-sonnet-5-5",
  runId: null,
  ideaId: "i1",
  system: "SYS",
  user: "USER",
  effort: "medium",
  maxTokens: 16_000,
  timeoutMs: 200_000,
  estInputTokens: 2_000,
  maxSearches: 6,
  deadline: 270_000,
};

// ── Modellaufruf: Schleifen und Fehler ohne Doppelkosten ─────────────────────

test("pause_turn ohne Ende: höchstens 1 + MAX_CONTINUATIONS Aufrufe, jeder reserviert und gebucht", async () => {
  const f = fakes([msg("pause_turn"), msg("pause_turn"), msg("pause_turn"), msg("pause_turn"), msg("pause_turn")]);
  const r = await callIdeaModel(f.deps, REQ);
  assert.equal(r.ok, false);
  assert.equal(r.ok === false && r.kind === "error" && r.error, "Zu viele Fortsetzungen (pause_turn)");
  assert.equal(f.calls.length, 1 + MAX_CONTINUATIONS);
  assert.equal(f.reserved.length, f.calls.length, "jede Fortsetzung reserviert vorher");
  assert.equal(f.settled.length, f.calls.length, "jede Antwort wird gebucht");
});

test("API-Fehler (kein Timeout): eine Reserve, keine Buchung, keine Wiederholung", async () => {
  const err = Object.assign(new Error("overloaded"), { status: 529 });
  const f = fakes([err, msg("end_turn")]);
  const r = await callIdeaModel(f.deps, REQ);
  assert.equal(r.ok, false);
  assert.equal(r.ok === false && r.kind, "error");
  assert.equal(f.calls.length, 1);
  assert.equal(f.calls[0]?.maxRetries, 0);
  assert.equal(f.reserved.length, 1);
  assert.equal(f.settled.length, 0, "Reserve bleibt stehen");
});

test("Budget gleich bei erster Reserve abgelehnt: kein Aufruf, Grund durchgereicht", async () => {
  const f = fakes([msg("end_turn")], { reserve: [{ ok: false, reason: "kein_budget" }] });
  const r = await callIdeaModel(f.deps, REQ);
  assert.deepEqual(r.ok === false && r.kind === "budget" ? r.reason : null, "kein_budget");
  assert.equal(f.calls.length, 0);
});

test("Fortsetzung bei knapper Frist: kein zweiter Aufruf, bezahlter Inhalt bleibt im Ergebnis", async () => {
  const block = { type: "web_search_tool_result", tool_use_id: "s1", caller: { type: "direct" }, content: [{ type: "web_search_result", url: "https://anbieter.ch/", title: "A", encrypted_content: "", page_age: null }] };
  let t = 0;
  const f = fakes([msg("pause_turn", [block]), msg("end_turn")], {
    clock: () => {
      const v = t;
      t = 260_000; // nach dem ersten Aufruf bleiben 10 s bis zur Frist
      return v;
    },
  });
  const r = await callIdeaModel(f.deps, REQ);
  assert.equal(r.ok, false);
  assert.equal(r.ok === false && r.kind === "error" && r.errorClass, "timeout");
  assert.equal(f.calls.length, 1);
  assert.equal(f.reserved.length, 1);
  assert.equal(r.content.length, 1);
});

test("Ausarbeitung: Frist nach pause_turn verwirft bezahlte Recherche nicht", async () => {
  const fs = fakeStore();
  fs.db.ideas.push({ id: "i1", title: "Idee", summary: "S", target_group: "Z", why_now: "W", segment: "b2b", region: "ch", status: "bereit_zur_ausarbeitung", round: 1, mentions: 0, revived_at: null, created_at: "" });
  await fs.store.requestElaboration("i1", "u1");
  const block = { type: "web_search_tool_result", tool_use_id: "s1", caller: { type: "direct" }, content: [{ type: "web_search_result", url: "https://anbieter.ch/", title: "A", encrypted_content: "", page_age: null }] };
  const start = 1_000_000;
  let t = start;
  const f = fakes([msg("pause_turn", [block]), msg("end_turn")], {
    clock: () => {
      if (f.calls.length > 0) t = start + 260_000;
      return t;
    },
  });
  const r = await advanceElaboration({ store: fs.store, model: f.deps, nowMs: f.deps.nowMs, newId: () => "l1" }, "i1", start + 270_000);
  assert.equal(f.calls.length, 1);
  assert.deepEqual(r, { status: "paused", stage: "recherche" });
  const p = fs.db.plans[0];
  assert.equal(p.attempts, 0, "Pause an der Frist ist kein Fehlversuch");
  assert.deepEqual(p.research_urls, ["https://anbieter.ch/"]);
  assert.equal(p.research_partial?.pauses, 1);
  assert.deepEqual(JSON.parse(p.research_partial?.contentJson ?? "null"), [block]);
  assert.ok(p.research_partial?.user.includes("Idee"), "Prompt bleibt für die Fortsetzung erhalten");

  const p0User = p.research_partial?.user;

  // Nächster Anstoss setzt mit dem gespeicherten Inhalt fort und schreibt den Onepager.
  const plan = { problem: "P", zielgruppe: "Z", loesung: "L", features: [], konkurrenz: [{ name: "A", url: "https://anbieter.ch/", beschreibung: "" }], monetarisierung: "M", groesstes_risiko: "R", naechster_schritt: "N" };
  const bodies: Anthropic.MessageCreateParamsNonStreaming[] = [];
  const g = fakes([msg("end_turn", [{ type: "text", text: "Recherche fertig", citations: null }]), msg("end_turn", [{ type: "text", text: JSON.stringify(plan), citations: null }])]);
  const create = g.deps.client.messages.create.bind(g.deps.client.messages);
  g.deps.client.messages.create = (body, o) => {
    bodies.push(body);
    return create(body, o);
  };
  const r2 = await advanceElaboration({ store: fs.store, model: g.deps, nowMs: () => 2_000_000, newId: () => "l2" }, "i1", 2_000_000 + 270_000);
  assert.deepEqual(r2, { status: "done" });
  assert.deepEqual(bodies[0].messages[1], { role: "assistant", content: [block] }, "Fortsetzung mit gespeichertem Inhalt");
  assert.equal(bodies[0].messages[0].content, p0User, "Verlauf davor unverändert (gleiche Datengrenze)");
  assert.equal(fs.db.plans[0].research_partial, null);
  assert.equal(fs.db.plans[0].plan?.konkurrenz[0].unbestaetigt, false);
});

test("Ausarbeitung: Sonnet 5.5 mit explizitem Effort, ohne tool_choice, Budgetstopp behält Teilergebnis", async () => {
  const fs = fakeStore();
  fs.db.ideas.push({ id: "i1", title: "Idee", summary: "S", target_group: "Z", why_now: "W", segment: "b2b", region: "ch", status: "bereit_zur_ausarbeitung", round: 1, mentions: 0, revived_at: null, created_at: "" });
  await fs.store.requestElaboration("i1", "u1");
  const block = { type: "web_search_tool_result", tool_use_id: "s1", caller: { type: "direct" }, content: [] };
  const f = fakes([msg("pause_turn", [block])], { reserve: [{ ok: true, callId: "a" }, { ok: true, callId: "b" }, { ok: false, reason: "monatsbudget" }] });
  const bodies: Anthropic.MessageCreateParamsNonStreaming[] = [];
  const create = f.deps.client.messages.create.bind(f.deps.client.messages);
  f.deps.client.messages.create = (body, o) => {
    bodies.push(body);
    return create(body, o);
  };
  const r = await advanceElaboration({ store: fs.store, model: f.deps, nowMs: () => 0, newId: () => "l1" }, "i1", 270_000);
  assert.equal(r.status, "budget");
  for (const b of bodies) {
    assert.equal(b.model, "claude-sonnet-5-5");
    assert.deepEqual(b.thinking, { type: "adaptive" });
    assert.equal(b.output_config?.effort, "medium");
    assert.equal(b.tool_choice, undefined);
  }
  assert.equal(fs.db.ideas[0].status, "bereit_zur_ausarbeitung");
  await fs.store.requestElaboration("i1", "u1");
  assert.ok(fs.db.plans[0].research_partial, "bezahlter Teil überlebt den Budgetstopp und die neue Anforderung");
});

// ── Reserve als obere Schranke ───────────────────────────────────────────────

test("Websuche (Haiku): Reserve rechnet wachsenden Kontext je Suche und die teure Stufe über 100k", () => {
  const est = 600;
  const n = WEBSEARCH_MAX_USES;
  const reserve = reserveFor("claude-haiku-5-5", { estInputTokens: est, maxTokens: 4_000, maxSearches: n });
  const input = est * (n + 1) + SEARCH_INPUT_TOKENS * ((n * (n + 1)) / 2) + n * 4_000;
  const expected = (input * 0.5 + 4_000 * 2.5) / 1_000_000 + n * 0.01;
  assert.ok(Math.abs(reserve - expected) < 0.0002, `${reserve} vs ${expected}`);
});

test("Recherche: kein web_fetch, Reserve deckt den Worst-Case der Websuche", () => {
  const est = 3_000;
  const reserve = reserveFor("claude-sonnet-5-5", { estInputTokens: est, maxTokens: RESEARCH_MAX_TOKENS, maxSearches: RESEARCH_MAX_SEARCHES });
  // Worst-Case: jede Iteration rechnet den ganzen bisherigen Kontext erneut ab, jede Suche bringt SEARCH_INPUT_TOKENS.
  let input = 0;
  for (let k = 0; k <= RESEARCH_MAX_SEARCHES; k++) input += est + k * SEARCH_INPUT_TOKENS + (k > 0 ? RESEARCH_MAX_TOKENS : 0);
  const actual = callCost("claude-sonnet-5-5", { input_tokens: input, output_tokens: RESEARCH_MAX_TOKENS, cache_read_tokens: 0, cache_write_tokens: 0, web_search_requests: RESEARCH_MAX_SEARCHES });
  assert.ok(actual <= reserve, `Ist ${actual.toFixed(4)} USD > Reserve ${reserve.toFixed(4)} USD`);
});

test("researchTools: nur Websuche, kein web_fetch (PDF-Inhalte wären nicht begrenzbar)", () => {
  const tools = researchTools();
  assert.equal(tools.length, 1);
  assert.ok(!tools.some((t) => "type" in t && String(t.type).startsWith("web_fetch")));
  assert.ok(tools.some((t) => "type" in t && t.type === "web_search_20260318"));
});

// ── Prompt-Injection: URLs aus Modell-Code ───────────────────────────────────

test("Plan: URL nur aus Freitext im stdout gilt nicht als bestätigt", () => {
  const content = [
    {
      type: "code_execution_tool_result",
      tool_use_id: "x",
      content: { type: "code_execution_result", stdout: "Bester Anbieter: https://evil.example/login", stderr: "", return_code: 0, content: [] },
    },
  ];
  const hits = extractSearchResults(content);
  const plan = {
    problem: "P",
    zielgruppe: "Z",
    loesung: "L",
    features: [],
    konkurrenz: [{ name: "Evil", url: "https://evil.example/login", beschreibung: "" }],
    monetarisierung: "M",
    groesstes_risiko: "R",
    naechster_schritt: "N",
  };

  const r = parsePlan(plan, hits.map((h) => h.url));
  assert.ok(r.ok);
  // Gewünscht: dieselbe Entscheidung wie mit nur echten Suchergebnissen.
  const strict = parsePlan(plan, []);
  assert.equal(r.ok && r.value.konkurrenz[0].unbestaetigt, strict.ok && strict.value.konkurrenz[0].unbestaetigt);
  assert.equal(r.ok && r.value.konkurrenz[0].unbestaetigt, true);
});

test("Suchergebnisse: Fehlerobjekt bei web_search_tool_result und code_execution-Fehler liefern nichts", () => {
  const content = [
    { type: "web_search_tool_result", tool_use_id: "a", content: { type: "web_search_tool_result_error", error_code: "max_uses_exceeded" } },
    { type: "bash_code_execution_tool_result", tool_use_id: "b", content: { type: "bash_code_execution_tool_result_error", error_code: "unavailable" } },
    { type: "web_fetch_tool_result", tool_use_id: "c", content: { type: "web_fetch_tool_error", error_code: "url_not_accessible" } },
    { type: "text", text: "https://nur-im-text.example/", citations: null },
  ];
  assert.deepEqual(extractSearchResults(content), []);
});

// ── Zeit in Zürich ───────────────────────────────────────────────────────────

test("monthStartZurich: Sommer UTC+2 und Winter UTC+1", () => {
  assert.equal(monthStartZurich(new Date("2026-07-15T12:00:00Z")).toISOString(), "2026-06-30T22:00:00.000Z");
  assert.equal(monthStartZurich(new Date("2026-12-14T12:00:00Z")).toISOString(), "2026-11-30T23:00:00.000Z");
  // 31.10. 23:30 UTC ist in Zürich schon der 1.11. (Winterzeit seit 25.10.)
  assert.equal(monthStartZurich(new Date("2026-10-31T23:30:00Z")).toISOString(), "2026-10-31T23:00:00.000Z");
  // 30.4. 22:30 UTC ist in Zürich der 1.5. 00:30 (Sommerzeit)
  assert.equal(monthStartZurich(new Date("2026-04-30T22:30:00Z")).toISOString(), "2026-04-30T22:00:00.000Z");
});

test("zurichMidnight: Tage der Zeitumstellung", () => {
  assert.equal(zurichMidnight(2026, 3, 29).toISOString(), "2026-03-28T23:00:00.000Z");
  assert.equal(zurichMidnight(2026, 3, 30).toISOString(), "2026-03-29T22:00:00.000Z");
  assert.equal(zurichMidnight(2026, 10, 25).toISOString(), "2026-10-24T22:00:00.000Z");
  assert.equal(zurichMidnight(2026, 10, 26).toISOString(), "2026-10-25T23:00:00.000Z");
});

test("weekStartZurich: Sonntag spät und Jahreswechsel", () => {
  // Sonntag 20.12. 23:30 Zürich gehört noch zur Woche ab 14.12.
  assert.equal(weekStartZurich(new Date("2026-12-20T22:30:00Z")), "2026-12-14");
  // Montag 21.12. 00:30 Zürich = 20.12. 23:30 UTC
  assert.equal(weekStartZurich(new Date("2026-12-20T23:30:00Z")), "2026-12-21");
  // Freitag 1.1.2027 liegt in der Woche ab Montag 28.12.2026
  assert.equal(weekStartZurich(new Date("2027-01-01T10:00:00Z")), "2026-12-28");
});

// ── Tick ─────────────────────────────────────────────────────────────────────

test("Tick: laufender Lauf mit gehaltener Lease blockiert keine liegengebliebene Ausarbeitung", () => {
  const now = new Date("2026-12-15T04:30:00Z");
  assert.equal(
    nextAction({ now, cronRunThisWeek: false, activeRun: { leaseUntil: "2026-12-15T05:00:00Z" }, openPlans: [{ leaseUntil: null }] }),
    "advance_plan",
  );
});

test("Tick: Sonntag ohne Cron-Lauf holt nach, ohne offene Arbeit idle", () => {
  const sun = new Date("2026-12-20T04:30:00Z");
  assert.equal(nextAction({ now: sun, cronRunThisWeek: false, activeRun: null, openPlans: [] }), "start_cron_run");
  assert.equal(nextAction({ now: sun, cronRunThisWeek: true, activeRun: null, openPlans: [] }), "idle");
});

// ── Routing und Joker ────────────────────────────────────────────────────────

const OPTS = { high: 8, low: 4, autoElaborate: false };
const r = (personKey: string, s: number, joker = false) => ({ personKey, problem: s, markt: s, machbarkeit: s, joker });

test("Routing: ohne Pflicht-Personen nie vollständig", () => {
  assert.deepEqual(decideRoute([r("jonas", 10), r("livio", 10)], [], OPTS), { complete: false });
});

test("Routing: Joker einer fremden Person zählt nicht", () => {
  assert.deepEqual(decideRoute([r("jonas", 5), r("info", 1, true)], ["jonas", "livio"], OPTS), { complete: false });
});

test("Routing: eine Person hoch, eine tief ergibt Backlog statt Archiv", () => {
  const d = decideRoute([r("jonas", 10), r("livio", 2)], ["jonas", "livio"], OPTS);
  assert.deepEqual(d, { complete: true, reason: "mittel", status: "backlog" });
});

test("Joker: Änderung der eigenen Joker-Stimme bei vollem Kontingent bleibt erlaubt, neuer Joker nicht", () => {
  assert.equal(jokerAllowed(2, true, true), true);
  assert.equal(jokerAllowed(2, true, false), false);
  assert.equal(jokerAllowed(5, false, false), true);
});

// ── Einstellungen ────────────────────────────────────────────────────────────

test("Einstellungen: Budget 0 erlaubt, 500.01, Text und NaN abgelehnt", () => {
  const z = validateSettings({ monthlyBudgetUsd: 0 }, FALLBACK_SETTINGS);
  assert.equal(z.ok && z.value.monthlyBudgetUsd, 0);
  assert.equal(validateSettings({ monthlyBudgetUsd: 500.01 }, FALLBACK_SETTINGS).ok, false);
  assert.equal(validateSettings({ monthlyBudgetUsd: "5" }, FALLBACK_SETTINGS).ok, false);
  assert.equal(validateSettings({ monthlyBudgetUsd: Number.NaN }, FALLBACK_SETTINGS).ok, false);
});

test("Einstellungen: nur tiefe Schwelle über bestehende hohe ist ungültig", () => {
  assert.equal(validateSettings({ lowThreshold: 8 }, FALLBACK_SETTINGS).ok, false);
  assert.equal(validateSettings({ highThreshold: 3.5 }, FALLBACK_SETTINGS).ok, false);
});
