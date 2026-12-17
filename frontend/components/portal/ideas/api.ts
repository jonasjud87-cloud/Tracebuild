import { fetchJson } from "@/lib/fetch-json";
import type { IdeaDetailView, RadarSummary, SettingsView } from "@/lib/ideas/types";

const BASE = "/api/portal/ideas";

export type Res<T> = { ok: true; data: T } | { ok: false; error: string };

async function call<T>(url: string, method = "GET", body?: unknown, fallback = "Aktion fehlgeschlagen."): Promise<Res<T>> {
  const res = await fetchJson<T>(`${BASE}${url}`, {
    init: { method, headers: body !== undefined ? { "Content-Type": "application/json" } : undefined, body: body !== undefined ? JSON.stringify(body) : undefined },
    fallbackError: fallback,
  });
  return res.ok ? { ok: true, data: res.data } : { ok: false, error: res.error };
}

export const ideasApi = {
  list: () => call<RadarSummary>("", "GET", undefined, "Ideen konnten nicht geladen werden."),
  detail: (id: string) => call<IdeaDetailView>(`/${id}`, "GET", undefined, "Idee konnte nicht geladen werden."),
  rate: (id: string, body: { problem: number; markt: number; machbarkeit: number; comment: string; joker: boolean }) =>
    call<IdeaDetailView>(`/${id}/rating`, "PUT", body, "Bewertung konnte nicht gespeichert werden."),
  elaborate: (id: string) => call<{ stage: string }>(`/${id}/elaborate`, "POST", {}, "Ausarbeitung konnte nicht gestartet werden."),
  adopt: (id: string) => call<{ slug: string }>(`/${id}/adopt`, "POST", {}, "Übernahme fehlgeschlagen."),
  startRun: () => call<{ runId: string }>("/runs", "POST", {}, "Lauf konnte nicht gestartet werden."),
  settings: () => call<SettingsView>("/settings", "GET", undefined, "Einstellungen konnten nicht geladen werden."),
  saveSettings: (body: Record<string, unknown>) => call<SettingsView>("/settings", "PATCH", body, "Einstellungen konnten nicht gespeichert werden."),
};
