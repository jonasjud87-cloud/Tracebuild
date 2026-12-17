import { test } from "node:test";
import assert from "node:assert/strict";
import type Anthropic from "@anthropic-ai/sdk";
import { TEST_SETTINGS } from "../fake-store";
import type { ModelDeps } from "../model";
import { fetchWebsearch, industriesFor, SEARCH_SCOPES, WEBSEARCH_MAX_USES, websearchPrompt } from "./websearch";

const NOW = Date.parse("2026-12-14T04:30:00Z");
const hit = (url: string) => ({ type: "web_search_tool_result", tool_use_id: "a", caller: { type: "direct" }, content: [{ type: "web_search_result", url, title: url, encrypted_content: "", page_age: null }] });

test("Websuche: Schweiz auf Deutsch, Weltmarkt auf Englisch, zusammen 10 bis 15 Suchen", () => {
  const total = SEARCH_SCOPES.length * WEBSEARCH_MAX_USES;
  assert.ok(total >= 10 && total <= 15);
  const ch = websearchPrompt(TEST_SETTINGS, "ch", NOW);
  const welt = websearchPrompt(TEST_SETTINGS, "welt", NOW);
  assert.ok(ch.system.includes("Schweiz und DACH") && ch.user.includes("Ich wünschte"));
  assert.ok(welt.system.includes("Weltmarkt") && welt.user.includes("I wish there was a tool"));
  for (const p of [ch, welt]) assert.ok(p.user.includes("KMU") && p.user.includes("Profil"));
});

test("Websuche: Branchen wechseln je Markt und Woche", () => {
  assert.notDeepEqual(industriesFor("ch", NOW), industriesFor("welt", NOW));
  assert.notDeepEqual(industriesFor("ch", NOW), industriesFor("ch", NOW + 7 * 86_400_000));
});

test("Websuche: scheitert ein Suchlauf, bleiben die Funde des anderen", async () => {
  let n = 0;
  const bodies: Anthropic.MessageCreateParamsNonStreaming[] = [];
  const deps: ModelDeps = {
    nowMs: () => NOW,
    ledger: { reserve: async () => ({ ok: true, callId: "c" }), settle: async () => undefined },
    client: {
      messages: {
        async create(body) {
          bodies.push(body);
          if (n++ === 0) throw Object.assign(new Error("x"), { status: 529 });
          return { content: [hit("https://example.com/a")], stop_reason: "end_turn", usage: { input_tokens: 10, output_tokens: 1 } } as unknown as Anthropic.Message;
        },
      },
    },
  };
  const r = await fetchWebsearch(deps, TEST_SETTINGS, { runId: "r1", deadline: NOW + 270_000 });
  assert.deepEqual(r.signals.map((s) => s.url), ["https://example.com/a"]);
  assert.ok(r.error);
  assert.equal(bodies.length, 2);
  for (const b of bodies) assert.ok(!JSON.stringify(b.tools).includes("web_fetch"));
});
