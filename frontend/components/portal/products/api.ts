import { fetchJson } from "@/lib/fetch-json";
import type { ProductDetail, ProductMetrics, ProductSummary } from "@/lib/products/types";

const BASE = "/api/portal/products";

export type Res<T> = { ok: true; data: T } | { ok: false; error: string };

async function call<T>(url: string, method = "GET", body?: unknown, fallback = "Aktion fehlgeschlagen."): Promise<Res<T>> {
  const res = await fetchJson<T>(`${BASE}${url}`, {
    init: { method, headers: body !== undefined ? { "Content-Type": "application/json" } : undefined, body: body !== undefined ? JSON.stringify(body) : undefined },
    fallbackError: fallback,
  });
  return res.ok ? { ok: true, data: res.data } : { ok: false, error: res.error };
}

export const productsApi = {
  list: () => call<{ products: ProductSummary[]; canEdit: boolean }>("", "GET", undefined, "Produkte konnten nicht geladen werden."),
  create: (body: Record<string, unknown>) => call<{ slug: string }>("", "POST", body, "Produkt konnte nicht angelegt werden."),
  metrics: () => call<ProductMetrics>("/metrics", "GET", undefined, "Kennzahlen konnten nicht geladen werden."),
  detail: (slug: string) => call<ProductDetail>(`/${slug}`, "GET", undefined, "Produkt konnte nicht geladen werden."),
  update: (slug: string, body: Record<string, unknown>) => call<ProductDetail>(`/${slug}`, "PATCH", body),
  remove: (slug: string) => call<{ ok: true }>(`/${slug}`, "DELETE"),
  addItem: (slug: string, kind: string, body: Record<string, unknown>) => call<ProductDetail>(`/${slug}/items/${kind}`, "POST", body),
  updateItem: (slug: string, kind: string, body: Record<string, unknown>) => call<ProductDetail>(`/${slug}/items/${kind}`, "PATCH", body),
  removeItem: (slug: string, kind: string, id: string) => call<ProductDetail>(`/${slug}/items/${kind}?id=${encodeURIComponent(id)}`, "DELETE"),
};
