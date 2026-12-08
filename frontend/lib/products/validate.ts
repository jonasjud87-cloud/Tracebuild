import { LINK_KINDS, MILESTONE_STATUS, PHASES } from "./types";

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

const bad = (error: string): { ok: false; error: string } => ({ ok: false, error });

export function cleanText(v: unknown, max: number, required = false): Result<string | null> {
  if (v === undefined || v === null) return required ? bad("Pflichtfeld fehlt.") : { ok: true, value: null };
  if (typeof v !== "string") return bad("Ungültiger Text.");
  const t = v.trim();
  if (!t) return required ? bad("Pflichtfeld fehlt.") : { ok: true, value: null };
  if (t.length > max) return bad(`Text ist zu lang (max. ${max} Zeichen).`);
  return { ok: true, value: t };
}

export function cleanUrl(v: unknown): Result<string | null> {
  const t = cleanText(v, 300);
  if (!t.ok || t.value === null) return t;
  if (t.value.startsWith("/") && !t.value.startsWith("//")) return t;
  try {
    const u = new URL(t.value);
    if (u.protocol === "https:") return { ok: true, value: u.toString() };
  } catch {}
  return bad("Link muss mit https:// beginnen oder ein interner Pfad wie /admin sein.");
}

export function cleanDate(v: unknown): Result<string | null> {
  if (v === undefined || v === null || v === "") return { ok: true, value: null };
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v))) return bad("Ungültiges Datum.");
  return { ok: true, value: v };
}

export function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return base || "produkt";
}

type Fields = Record<string, unknown>;

export function validateProduct(raw: Fields, partial: boolean): Result<Fields> {
  const out: Fields = {};
  const take = (key: string, col: string, fn: (v: unknown) => Result<string | null>) => {
    if (raw[key] === undefined && !(key === "name" && !partial)) return null;
    const r = fn(raw[key]);
    if (!r.ok) return r.error;
    out[col] = r.value;
    return null;
  };
  const errors = [
    raw.name !== undefined || !partial ? take("name", "name", (v) => cleanText(v, 80, true)) : null,
    take("tagline", "tagline", (v) => cleanText(v, 160)),
    take("description", "description", (v) => cleanText(v, 2000)),
    take("version", "version", (v) => cleanText(v, 30)),
    take("appUrl", "app_url", cleanUrl),
    take("adminUrl", "admin_url", cleanUrl),
    take("websiteUrl", "website_url", cleanUrl),
  ].filter(Boolean);
  if (errors.length) return bad(String(errors[0]));
  if (raw.phase !== undefined) {
    if (typeof raw.phase !== "string" || !PHASES.some((p) => p.value === raw.phase)) return bad("Ungültige Phase.");
    out.phase = raw.phase;
  }
  return { ok: true, value: out };
}

export type ItemKind = "milestones" | "releases" | "links" | "members";

export const ITEM_TABLES: Record<ItemKind, string> = {
  milestones: "hub_product_milestones",
  releases: "hub_product_releases",
  links: "hub_product_links",
  members: "hub_product_members",
};

export function isItemKind(v: string): v is ItemKind {
  return v in ITEM_TABLES;
}

export function validateItem(kind: ItemKind, raw: Fields, partial: boolean): Result<Fields> {
  const out: Fields = {};
  const set = (col: string, r: Result<string | null>) => {
    if (!r.ok) return r.error;
    out[col] = r.value;
    return null;
  };
  const err: (string | null)[] = [];
  const has = (k: string) => raw[k] !== undefined;

  if (kind === "milestones") {
    if (has("title") || !partial) err.push(set("title", cleanText(raw.title, 120, true)));
    if (has("description")) err.push(set("description", cleanText(raw.description, 400)));
    if (has("dueDate")) err.push(set("due_date", cleanDate(raw.dueDate)));
    if (has("status")) {
      if (typeof raw.status !== "string" || !MILESTONE_STATUS.some((s) => s.value === raw.status)) return bad("Ungültiger Status.");
      out.status = raw.status;
      out.done_at = raw.status === "erledigt" ? new Date().toISOString() : null;
    }
  } else if (kind === "releases") {
    if (has("version") || !partial) err.push(set("version", cleanText(raw.version, 30, true)));
    if (has("title")) err.push(set("title", cleanText(raw.title, 120)));
    if (has("notes")) err.push(set("notes", cleanText(raw.notes, 4000)));
    if (has("releasedAt")) {
      const d = cleanDate(raw.releasedAt);
      if (!d.ok) return d;
      if (d.value) out.released_at = d.value;
    }
  } else if (kind === "links") {
    if (has("label") || !partial) err.push(set("label", cleanText(raw.label, 80, true)));
    if (has("url") || !partial) {
      const u = cleanUrl(raw.url);
      if (u.ok && u.value === null) err.push("Link fehlt.");
      else err.push(set("url", u));
    }
    if (has("kind")) {
      if (typeof raw.kind !== "string" || !LINK_KINDS.some((k) => k.value === raw.kind)) return bad("Ungültige Link-Art.");
      out.kind = raw.kind;
    }
  } else {
    if (has("role") || !partial) err.push(set("role", cleanText(raw.role, 60, true)));
    if (!partial) {
      if (typeof raw.userId !== "string" || !raw.userId) return bad("Person fehlt.");
      out.user_id = raw.userId;
    }
  }
  const first = err.find((e) => e);
  if (first) return bad(first);
  return { ok: true, value: out };
}
