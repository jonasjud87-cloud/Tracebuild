/**
 * Ein Modellaufruf des Ideen-Radars mit harter Budgetgrenze. Ohne Next, Client und Buchhaltung werden
 * übergeben (testbar ohne Netz).
 *
 * Ablauf je Teilaufruf: reservieren (RPC mit Lock) → Aufruf → echte Kosten buchen. Ohne Reservierung kein
 * Aufruf. pause_turn wird höchstens zweimal fortgesetzt, jede Fortsetzung reserviert neu. Bei Timeout oder
 * Absturz bleibt die Reservierung stehen: Die Grenze greift im Zweifel zu früh.
 * Keine SDK-Wiederholungen (maxRetries 0): jede Wiederholung wäre ein unreservierter, bezahlter Aufruf.
 * Prompt, Antworttext und Schlüssel werden nie geloggt.
 */
import type Anthropic from "@anthropic-ai/sdk";
import { classifyModelError, type ModelErrorClass } from "@/lib/analysis-stages/errors";
import type { ReserveOutcome, ReserveReason } from "./budget";
import { callCost, reserveFor, SEARCH_INPUT_TOKENS, type CallUsage, type IdeaModel } from "./pricing";
import type { JsonFormat } from "./schemas";

export type CallKind = "websuche" | "vorfilter" | "verdichten" | "recherche" | "plan";
export type Effort = "low" | "medium" | "high";

export type ModelClient = {
  messages: {
    create(
      body: Anthropic.MessageCreateParamsNonStreaming,
      options?: { timeout?: number; signal?: AbortSignal; maxRetries?: number },
    ): PromiseLike<Anthropic.Message>;
  };
};

export type SettlePatch = {
  cost_usd: number;
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens: number;
  cache_write_tokens: number;
  web_search_requests: number;
  stop_reason: string | null;
  /** Echte Kosten über der Reserve: Obergrenze war zu tief, im Protokoll markiert. */
  over_reserve: boolean;
};

export type Ledger = {
  reserve(a: { kind: CallKind; model: IdeaModel; reserveUsd: number; runId: string | null; ideaId: string | null }): Promise<ReserveOutcome>;
  settle(callId: string, patch: SettlePatch): Promise<void>;
};

export type ModelDeps = { client: ModelClient; ledger: Ledger; nowMs: () => number };

export type ModelRequest = {
  kind: CallKind;
  model: IdeaModel;
  runId: string | null;
  ideaId: string | null;
  system: string;
  user: string;
  tools?: Anthropic.ToolUnion[];
  format?: JsonFormat;
  effort: Effort;
  maxTokens: number;
  timeoutMs: number;
  estInputTokens: number;
  maxSearches?: number;
  /** Bezahlter Assistant-Inhalt eines früheren, an der Frist angehaltenen Aufrufs: wird unverändert fortgesetzt. */
  resume?: unknown[];
  /** Absolute Frist (ms seit Epoch); kein Teilaufruf startet mit weniger als minCallMs Restzeit. */
  deadline: number;
  minCallMs?: number;
};

export type ModelResult =
  | { ok: true; text: string; content: unknown[]; costUsd: number; calls: number }
  | { ok: false; kind: "budget"; reason: ReserveReason; costUsd: number; content: unknown[] }
  | {
      ok: false;
      kind: "error";
      error: string;
      errorClass: ModelErrorClass | "parse";
      costUsd: number;
      content: unknown[];
      /** true: Frist nach bezahltem pause_turn erreicht; `content` lässt sich mit `resume` fortsetzen. */
      resumable?: boolean;
    };

export const MAX_CONTINUATIONS = 2;
const DEFAULT_MIN_CALL_MS = 20_000;

/** Grobe Schätzung: 1 Token je 3 Zeichen (Deutsch, eher zu hoch). */
export function estimateTokens(...texts: string[]): number {
  return Math.ceil(texts.reduce((n, t) => n + t.length, 0) / 3) + 500;
}

function usageOf(m: Anthropic.Message): CallUsage {
  const u = m.usage;
  return {
    input_tokens: u?.input_tokens ?? 0,
    output_tokens: u?.output_tokens ?? 0,
    cache_read_tokens: u?.cache_read_input_tokens ?? 0,
    cache_write_tokens: u?.cache_creation_input_tokens ?? 0,
    web_search_requests: u?.server_tool_use?.web_search_requests ?? 0,
  };
}

function textOf(content: readonly unknown[]): string {
  return content
    .map((b) => (b && typeof b === "object" && (b as { type?: unknown }).type === "text" ? String((b as { text?: unknown }).text ?? "") : ""))
    .join("");
}

export async function callIdeaModel(deps: ModelDeps, req: ModelRequest): Promise<ModelResult> {
  const messages: Anthropic.MessageParam[] = [{ role: "user", content: req.user }];
  const all: unknown[] = [];
  if (req.resume?.length) {
    // Gespeicherter Inhalt eines pause_turn, unverändert zurückgegeben (inklusive Tool- und Thinking-Blöcken).
    messages.push({ role: "assistant", content: req.resume as Anthropic.ContentBlockParam[] });
    all.push(...req.resume);
  }
  const minCall = req.minCallMs ?? DEFAULT_MIN_CALL_MS;
  let costUsd = 0;
  let estInput = req.estInputTokens;

  for (let call = 0; call <= MAX_CONTINUATIONS; call++) {
    const remaining = req.deadline - deps.nowMs();
    if (remaining < minCall) {
      // Nach einem bezahlten pause_turn (oder mit Resume-Inhalt) lässt sich später fortsetzen.
      const resumable = all.length > 0 && (call > 0 || !!req.resume?.length);
      return { ok: false, kind: "error", error: "Zeitbudget aufgebraucht", errorClass: "timeout", costUsd, content: all, resumable };
    }
    const reserveUsd = reserveFor(req.model, { estInputTokens: estInput, maxTokens: req.maxTokens, maxSearches: req.maxSearches });
    const reservation = await deps.ledger.reserve({ kind: req.kind, model: req.model, reserveUsd, runId: req.runId, ideaId: req.ideaId });
    if (!reservation.ok) return { ok: false, kind: "budget", reason: reservation.reason, costUsd, content: all };

    const timeout = Math.max(5_000, Math.min(req.timeoutMs, remaining));
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    let message: Anthropic.Message;
    try {
      message = await deps.client.messages.create(
        {
          model: req.model,
          max_tokens: req.maxTokens,
          system: req.system,
          messages,
          thinking: { type: "adaptive" },
          output_config: req.format ? { effort: req.effort, format: req.format } : { effort: req.effort },
          ...(req.tools?.length ? { tools: req.tools } : {}),
        },
        { timeout, signal: controller.signal, maxRetries: 0 },
      );
    } catch (e) {
      // Keine Usage bekannt: Reservierung bleibt stehen.
      const cls = controller.signal.aborted ? "timeout" : classifyModelError(e).error_class;
      return { ok: false, kind: "error", error: cls === "timeout" ? "Zeitüberschreitung beim Modellaufruf" : `Modellfehler (${cls})`, errorClass: cls, costUsd, content: all };
    } finally {
      clearTimeout(timer);
    }

    const usage = usageOf(message);
    const cost = callCost(req.model, usage);
    costUsd += cost;
    const overReserve = cost > reserveUsd;
    // Ohne Inhalte und Schlüssel: nur Art, Modell und Beträge.
    if (overReserve) console.warn("Ideen-Radar: Kosten über Reserve", req.kind, req.model, cost.toFixed(4), reserveUsd.toFixed(4));
    await deps.ledger.settle(reservation.callId, {
      cost_usd: Math.round(cost * 10_000) / 10_000,
      input_tokens: usage.input_tokens,
      output_tokens: usage.output_tokens,
      cache_read_tokens: usage.cache_read_tokens,
      cache_write_tokens: usage.cache_write_tokens,
      web_search_requests: usage.web_search_requests,
      stop_reason: message.stop_reason ?? null,
      over_reserve: overReserve,
    });
    all.push(...message.content);

    switch (message.stop_reason) {
      case "end_turn":
        return { ok: true, text: textOf(all), content: all, costUsd, calls: call + 1 };
      case "pause_turn":
        // Inhalt unverändert anhängen (inklusive server_tool_use und Ergebnisblöcken), dann fortsetzen.
        // Gesamter bisheriger Inhalt als eine Nachricht: dieselbe Form wie bei `resume`.
        messages[1] = { role: "assistant", content: [...all] as Anthropic.ContentBlockParam[] };
        // Obergrenze: Basis + alle erlaubten Suchen + Output. Nicht die Usage nehmen: Treffer der letzten
        // Iteration sind dort noch nicht verrechnet, gehen bei der Fortsetzung aber als Input mit.
        estInput += (req.maxSearches ?? 0) * SEARCH_INPUT_TOKENS + usage.output_tokens + 500;
        continue;
      case "refusal":
        return { ok: false, kind: "error", error: `Modell hat abgelehnt (${message.stop_details?.category ?? "unbekannt"})`, errorClass: "refusal", costUsd, content: all };
      case "max_tokens":
        return { ok: false, kind: "error", error: `Antwort bei ${req.maxTokens} Tokens abgeschnitten`, errorClass: "max_tokens", costUsd, content: all };
      default:
        return { ok: false, kind: "error", error: `Unerwarteter stop_reason: ${message.stop_reason ?? "keiner"}`, errorClass: "other", costUsd, content: all };
    }
  }
  return { ok: false, kind: "error", error: "Zu viele Fortsetzungen (pause_turn)", errorClass: "other", costUsd, content: all };
}
