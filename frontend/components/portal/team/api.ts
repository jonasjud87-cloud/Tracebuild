import { fetchJson } from "@/lib/fetch-json";
import type { TeamData } from "@/lib/team/types";

export type Res<T> = { ok: true; data: T } | { ok: false; error: string };

async function call(url: string, method = "GET", body?: unknown, fallback = "Aktion fehlgeschlagen."): Promise<Res<TeamData>> {
  const res = await fetchJson<TeamData>(`/api/portal/team${url}`, {
    init: { method, headers: body !== undefined ? { "Content-Type": "application/json" } : undefined, body: body !== undefined ? JSON.stringify(body) : undefined },
    fallbackError: fallback,
  });
  return res.ok ? { ok: true, data: res.data } : { ok: false, error: res.error };
}

export const teamApi = {
  load: () => call("", "GET", undefined, "Team konnte nicht geladen werden."),
  patch: (userId: string, body: { reportsTo?: string | null; department?: string | null; position?: string | null }) => call(`/${userId}`, "PATCH", body),
  moveProduct: (userId: string, from: string | null, to: string | null) => call(`/${userId}/products`, "POST", { from, to }),
};
