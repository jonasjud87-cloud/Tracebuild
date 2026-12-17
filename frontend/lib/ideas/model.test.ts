import { test } from "node:test";
import assert from "node:assert/strict";
import type Anthropic from "@anthropic-ai/sdk";
import type { ReserveOutcome } from "./budget";
import { callIdeaModel, type Ledger, type ModelClient, type ModelRequest, type SettlePatch } from "./model";
import { WEB_SEARCH_USD } from "./pricing";

type Resp = Partial<Anthropic.Message> & { stop_reason: Anthropic.Message["stop_reason"] };

function message(r: Resp): Anthropic.Message {
  return {
    id: "msg",
    type: "message",
    role: "assistant",
    model: "claude-sonnet-5-5",
    content: [{ type: "text", text: "ok", citations: null }],
    stop_sequence: null,
    stop_details: null,
    container: null,
    usage: {
      input_tokens: 1000,
      output_tokens: 100,
      cache_creation_input_tokens: 0,
      cache_read_input_tokens: 0,
      cache_creation: null,
      inference_geo: null,
      output_tokens_details: null,
      server_tool_use: null,
      service_tier: null,
    },
    ...r,
  } as Anthropic.Message;
}

function fakes(responses: Array<Resp | Error>, reserve: ReserveOutcome[] = []) {
  const bodies: Anthropic.MessageCreateParamsNonStreaming[] = [];
  const options: Array<{ maxRetries?: number } | undefined> = [];
  const reserved: number[] = [];
  const settled: Array<{ id: string; patch: SettlePatch }> = [];
  let i = 0;
  const client: ModelClient = {
    messages: {
      async create(body, opts) {
        bodies.push(JSON.parse(JSON.stringify(body)) as Anthropic.MessageCreateParamsNonStreaming);
        options.push(opts);
        const r = responses[i++];
        if (r instanceof Error) throw r;
        return message(r);
      },
    },
  };
  let n = 0;
  const ledger: Ledger = {
    async reserve(a) {
      reserved.push(a.reserveUsd);
      return reserve[n++] ?? { ok: true, callId: `c${n}` };
    },
    async settle(id, patch) {
      settled.push({ id, patch });
    },
  };
  return { deps: { client, ledger, nowMs: () => 0 }, bodies, options, reserved, settled };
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

test("ohne Reservierung kein Aufruf", async () => {
  const f = fakes([{ stop_reason: "end_turn" }], [{ ok: false, reason: "kein_budget" }]);
  const r = await callIdeaModel(f.deps, REQ);
  assert.deepEqual(r.ok === false && r.kind === "budget" && r.reason, "kein_budget");
  assert.equal(f.bodies.length, 0);
});

test("Normalfall: Parameter, Buchung, keine SDK-Wiederholungen", async () => {
  const f = fakes([{ stop_reason: "end_turn" }]);
  const r = await callIdeaModel(f.deps, { ...REQ, format: { type: "json_schema", schema: { type: "object" } } });
  assert.ok(r.ok);
  assert.equal(r.ok && r.text, "ok");
  const b = f.bodies[0];
  assert.deepEqual(b.thinking, { type: "adaptive" });
  assert.deepEqual(b.output_config, { effort: "medium", format: { type: "json_schema", schema: { type: "object" } } });
  assert.equal(b.tool_choice, undefined);
  assert.equal(f.options[0]?.maxRetries, 0);
  assert.equal(f.settled.length, 1);
  assert.equal(f.settled[0].id, "c1");
  assert.equal(f.settled[0].patch.cost_usd, Math.round(((1000 * 2 + 100 * 10) / 1e6) * 10_000) / 10_000);
  assert.ok(f.reserved[0] >= f.settled[0].patch.cost_usd);
});

test("pause_turn: zweimal reserviert, Inhalt unverändert angehängt", async () => {
  const toolBlocks = [
    { type: "server_tool_use", id: "s1", name: "web_search", input: { query: "x" }, caller: { type: "direct" } },
    { type: "web_search_tool_result", tool_use_id: "s1", caller: { type: "direct" }, content: [] },
  ] as unknown as Anthropic.ContentBlock[];
  const f = fakes([{ stop_reason: "pause_turn", content: toolBlocks }, { stop_reason: "end_turn" }]);
  const r = await callIdeaModel(f.deps, REQ);
  assert.ok(r.ok);
  assert.equal(f.reserved.length, 2);
  assert.equal(f.settled.length, 2);
  const second = f.bodies[1].messages;
  assert.equal(second.length, 2);
  assert.equal(second[1].role, "assistant");
  assert.deepEqual(second[1].content, JSON.parse(JSON.stringify(toolBlocks)));
  assert.equal(r.ok && r.content.length, 3);
});

test("pause_turn: zweite Reserve abgelehnt, kein weiterer Aufruf", async () => {
  const f = fakes([{ stop_reason: "pause_turn" }, { stop_reason: "end_turn" }], [{ ok: true, callId: "a" }, { ok: false, reason: "monatsbudget" }]);
  const r = await callIdeaModel(f.deps, REQ);
  assert.equal(r.ok === false && r.kind, "budget");
  assert.equal(f.bodies.length, 1);
  assert.ok(r.costUsd > 0, "Kosten des ersten Teils bleiben sichtbar");
});

test("refusal: Fehler, Kosten trotzdem gebucht", async () => {
  const f = fakes([{ stop_reason: "refusal", stop_details: { type: "refusal", category: "cyber", explanation: null } as Anthropic.Message["stop_details"] }]);
  const r = await callIdeaModel(f.deps, REQ);
  assert.equal(r.ok, false);
  assert.match(r.ok === false && r.kind === "error" ? r.error : "", /abgelehnt \(cyber\)/);
  assert.equal(f.settled.length, 1);
  assert.equal(f.settled[0].patch.stop_reason, "refusal");
});

test("max_tokens ist ein Fehler", async () => {
  const f = fakes([{ stop_reason: "max_tokens" }]);
  const r = await callIdeaModel(f.deps, REQ);
  assert.equal(r.ok === false && r.kind === "error" && r.errorClass, "max_tokens");
});

test("Timeout: Reservierung bleibt stehen, keine Buchung", async () => {
  const err = Object.assign(new Error("Request timed out."), { name: "APIConnectionTimeoutError" });
  const f = fakes([err]);
  const r = await callIdeaModel(f.deps, REQ);
  assert.equal(r.ok === false && r.kind === "error" && r.errorClass, "timeout");
  assert.equal(f.reserved.length, 1);
  assert.equal(f.settled.length, 0);
  assert.ok(!(r.ok === false && r.kind === "error" && r.error.includes("USER")), "kein Prompt im Fehler");
});

test("web_search_requests fliessen in die Kosten", async () => {
  const f = fakes([
    {
      stop_reason: "end_turn",
      usage: {
        input_tokens: 0,
        output_tokens: 0,
        cache_creation_input_tokens: 0,
        cache_read_input_tokens: 0,
        cache_creation: null,
        inference_geo: null,
        output_tokens_details: null,
        server_tool_use: { web_search_requests: 3, web_fetch_requests: 1 },
        service_tier: null,
      },
    },
  ]);
  const r = await callIdeaModel(f.deps, REQ);
  assert.equal(r.ok && r.costUsd, 3 * WEB_SEARCH_USD);
  assert.equal(f.settled[0].patch.web_search_requests, 3);
});

test("zu wenig Restzeit: kein Aufruf, keine Reserve", async () => {
  const f = fakes([{ stop_reason: "end_turn" }]);
  const r = await callIdeaModel(f.deps, { ...REQ, deadline: 10_000 });
  assert.equal(r.ok, false);
  assert.equal(f.reserved.length, 0);
});

test("Kosten über Reserve: Buchung markiert, Warnung ohne Inhalte", async () => {
  const big = { input_tokens: 5_000_000, output_tokens: 0, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, cache_creation: null, inference_geo: null, output_tokens_details: null, server_tool_use: null, service_tier: null };
  const f = fakes([{ stop_reason: "end_turn", usage: big }, { stop_reason: "end_turn" }]);
  const warns: unknown[][] = [];
  const orig = console.warn;
  console.warn = (...a: unknown[]) => void warns.push(a);
  try {
    await callIdeaModel(f.deps, REQ);
    await callIdeaModel(f.deps, REQ);
  } finally {
    console.warn = orig;
  }
  assert.equal(f.settled[0].patch.over_reserve, true);
  assert.equal(f.settled[1].patch.over_reserve, false);
  assert.equal(warns.length, 1);
  assert.ok(!JSON.stringify(warns).includes("SYS") && !JSON.stringify(warns).includes("USER"));
});

test("Resume: gespeicherter Inhalt geht unverändert als Assistant-Nachricht mit", async () => {
  const saved = [{ type: "server_tool_use", id: "s1", name: "web_search", input: { query: "q" } }];
  const f = fakes([{ stop_reason: "end_turn" }]);
  const r = await callIdeaModel(f.deps, { ...REQ, resume: saved });
  assert.ok(r.ok);
  assert.deepEqual(f.bodies[0].messages[1], { role: "assistant", content: saved });
  assert.equal(r.ok && r.content.length, 2);
});

test("Resume ohne Restzeit: kein Aufruf, Inhalt bleibt fortsetzbar", async () => {
  const saved = [{ type: "text", text: "teil", citations: null }];
  const f = fakes([{ stop_reason: "end_turn" }]);
  const r = await callIdeaModel(f.deps, { ...REQ, resume: saved, deadline: 10_000 });
  assert.equal(f.reserved.length, 0);
  assert.equal(r.ok === false && r.kind === "error" && r.resumable, true);
});
