import { test } from "node:test";
import assert from "node:assert/strict";
import { callCost, reserveFor, reserveInputTokens, type CallUsage } from "./pricing";

const u = (p: Partial<CallUsage>): CallUsage => ({ input_tokens: 0, output_tokens: 0, cache_read_tokens: 0, cache_write_tokens: 0, web_search_requests: 0, ...p });
const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test("Haiku: genau 100 000 Prompt-Tokens noch tiefe Stufe", () => {
  close(callCost("claude-haiku-5-5", u({ input_tokens: 100_000, output_tokens: 1_000_000 })), 0.01 + 0.5);
});

test("Haiku: 100 001 Prompt-Tokens hohe Stufe, auch für Output", () => {
  close(callCost("claude-haiku-5-5", u({ input_tokens: 100_001, output_tokens: 1_000_000 })), (100_001 * 0.5) / 1e6 + 2.5);
});

test("Haiku: Cache-Reads und -Writes zählen für die Stufe", () => {
  const c = callCost("claude-haiku-5-5", u({ input_tokens: 50_000, cache_read_tokens: 40_000, cache_write_tokens: 10_001 }));
  close(c, (50_000 * 0.5 + 10_001 * 0.5 * 1.25 + 40_000 * 0.05) / 1e6);
});

test("Sonnet mit 3 Suchen und Cache-Faktoren", () => {
  const c = callCost("claude-sonnet-5-5", u({ input_tokens: 10_000, output_tokens: 2_000, cache_write_tokens: 1_000, cache_read_tokens: 5_000, web_search_requests: 3 }));
  close(c, (10_000 * 2 + 1_000 * 2 * 1.25 + 5_000 * 0.1 + 2_000 * 10) / 1e6 + 0.03);
});

test("Opus hat keinen Preis im Ideen-Radar", () => {
  assert.throws(() => callCost("claude-opus-5-5", u({})));
});

test("Sonnet 2/10", () => {
  close(callCost("claude-sonnet-5-5", u({ input_tokens: 1e6, output_tokens: 1e6 })), 12);
});

test("unbekanntes Modell wirft", () => {
  assert.throws(() => callCost("claude-sonnet-5", u({})));
  assert.throws(() => reserveFor("gpt", { estInputTokens: 1, maxTokens: 1 }));
});

test("Reserve deckt volle Ausschöpfung mit wachsendem Kontext je Suche", () => {
  // 6 Suchen: Basis 7× abgerechnet, Suchanteil 40k × (1 + … + 6) = 840k.
  assert.equal(reserveInputTokens({ estInputTokens: 20_000, maxTokens: 0, maxSearches: 6 }), 20_000 * 7 + 40_000 * 21);
  const r = reserveFor("claude-sonnet-5-5", { estInputTokens: 20_000, maxTokens: 16_000, maxSearches: 6 });
  const full = callCost("claude-sonnet-5-5", u({ input_tokens: 980_000, output_tokens: 16_000, web_search_requests: 6 }));
  assert.ok(r >= full);
  const h = reserveFor("claude-haiku-5-5", { estInputTokens: 30_000, maxTokens: 4_000, maxSearches: 5 });
  assert.ok(h >= callCost("claude-haiku-5-5", u({ input_tokens: 780_000, output_tokens: 4_000, web_search_requests: 5 })));
});

test("Reserve ohne Suchen: nur Basis und Output", () => {
  assert.equal(reserveInputTokens({ estInputTokens: 5_000, maxTokens: 0 }), 5_000);
  close(reserveFor("claude-sonnet-5-5", { estInputTokens: 5_000, maxTokens: 1_000 }), (5_000 * 2 + 1_000 * 10) / 1_000_000);
});

test("negative oder kaputte Usage zählt als 0", () => {
  close(callCost("claude-sonnet-5-5", u({ input_tokens: -5, output_tokens: Number.NaN })), 0);
});
