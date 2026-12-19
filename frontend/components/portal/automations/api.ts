import type { AutomationsOverview, ContractView, CustomerOption, PreviewView, RunView } from "@/lib/automations/types";
import { fetchJson } from "@/lib/fetch-json";

const BASE = "/api/portal/automations";
/** Etwas länger als maxDuration der Ausführung (60 s). */
const RUN_TIMEOUT_MS = 65_000;

export type Res<T> = { ok: true; data: T } | { ok: false; error: string };

async function call<T>(url: string, method = "GET", body?: unknown, fallback = "Aktion fehlgeschlagen.", timeoutMs?: number): Promise<Res<T>> {
  const res = await fetchJson<T>(`${BASE}${url}`, {
    init: { method, headers: body !== undefined ? { "Content-Type": "application/json" } : undefined, body: body !== undefined ? JSON.stringify(body) : undefined },
    fallbackError: fallback,
    timeoutMs,
  });
  return res.ok ? { ok: true, data: res.data } : { ok: false, error: res.error };
}

export const automationsApi = {
  list: () => call<AutomationsOverview>("", "GET", undefined, "Automationen konnten nicht geladen werden."),
  customers: () => call<{ customers: CustomerOption[] }>("/customers", "GET", undefined, "Kunden konnten nicht geladen werden."),
  preview: (key: string, input: Record<string, string>) => call<PreviewView>(`/${encodeURIComponent(key)}/preview`, "POST", { input }, "Vorschau konnte nicht erstellt werden."),
  start: (key: string, input: Record<string, string>, idempotencyKey: string) =>
    call<RunView>("/runs", "POST", { key, input, idempotencyKey, confirm: true }, "Automation konnte nicht gestartet werden.", RUN_TIMEOUT_MS),
  runs: () => call<{ runs: RunView[] }>("/runs", "GET", undefined, "Verlauf konnte nicht geladen werden."),
  resume: (id: string) => call<RunView>(`/runs/${encodeURIComponent(id)}/resume`, "POST", {}, "Lauf konnte nicht fortgesetzt werden.", RUN_TIMEOUT_MS),
  contract: (id: string) => call<ContractView>(`/contracts/${encodeURIComponent(id)}`, "GET", undefined, "Entwurf konnte nicht geladen werden."),
};
