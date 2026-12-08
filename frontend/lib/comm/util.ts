import { COMM_MAX_BODY, COMM_MAX_FILE_BYTES, type CommPollInput } from "./types";

const COLORS = ["#5b9cf0", "#38bdd8", "#34c77b", "#e3c248", "#f09a45", "#ef5a6a", "#e879b9", "#9b7bf0"];

export function dmKey(a: string, b: string): string {
  return a < b ? `${a}:${b}` : `${b}:${a}`;
}

export function memberColor(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return COLORS[h % COLORS.length];
}

const GIF_URL = /^https:\/\/media\d*\.giphy\.com\/[^\s]+$/;

export function parseGif(body: string): string | null {
  if (!body.startsWith("gif:")) return null;
  const url = body.slice(4).trim();
  return url.length <= 400 && GIF_URL.test(url) ? url : null;
}

export function bodyLabel(body: string): string {
  return parseGif(body) ? "GIF" : body;
}

const REACTION = new RegExp(String.raw`^(?:\p{Regional_Indicator}{2}|[#*0-9]\ufe0f?\u20e3|\p{Extended_Pictographic}(?:[\p{Extended_Pictographic}\u200d\ufe0f\u{1F3FB}-\u{1F3FF}])*)$`, "u");

export function isReactionEmoji(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= 16 && REACTION.test(value);
}

export function previewOf(body: string, opts: { poll?: boolean; files?: number } = {}): string {
  if (parseGif(body)) return "GIF";
  const text = body.replace(/\s+/g, " ").trim();
  if (opts.poll) return `📊 ${text}`.slice(0, 120);
  if (!text && opts.files) return opts.files === 1 ? "📎 Datei" : `📎 ${opts.files} Dateien`;
  return text.slice(0, 120);
}

export type Validated<T> = { ok: true; value: T } | { ok: false; error: string };

export function validateBody(body: unknown, required: boolean): Validated<string> {
  if (body === undefined || body === null) return required ? { ok: false, error: "Nachricht fehlt." } : { ok: true, value: "" };
  if (typeof body !== "string") return { ok: false, error: "Ungültige Nachricht." };
  const t = body.trim();
  if (required && !t) return { ok: false, error: "Nachricht fehlt." };
  if (t.startsWith("gif:") && !parseGif(t)) return { ok: false, error: "Ungültiges GIF." };
  if (t.length > COMM_MAX_BODY) return { ok: false, error: `Nachricht ist zu lang (max. ${COMM_MAX_BODY} Zeichen).` };
  return { ok: true, value: t };
}

export function validatePoll(input: unknown): Validated<CommPollInput> {
  if (!input || typeof input !== "object") return { ok: false, error: "Ungültige Abstimmung." };
  const p = input as Record<string, unknown>;
  const question = typeof p.question === "string" ? p.question.trim() : "";
  if (question.length < 1 || question.length > 200) return { ok: false, error: "Die Frage muss 1 bis 200 Zeichen lang sein." };
  if (!Array.isArray(p.options)) return { ok: false, error: "Optionen fehlen." };
  const options = p.options.map((o) => (typeof o === "string" ? o.trim() : "")).filter(Boolean);
  const unique = Array.from(new Set(options));
  if (unique.length < 2) return { ok: false, error: "Mindestens zwei verschiedene Optionen nötig." };
  if (unique.length > 10) return { ok: false, error: "Maximal 10 Optionen." };
  if (unique.some((o) => o.length > 100)) return { ok: false, error: "Eine Option ist zu lang (max. 100 Zeichen)." };
  let closesAt: string | null = null;
  if (typeof p.closesAt === "string" && p.closesAt) {
    const t = Date.parse(p.closesAt);
    if (Number.isNaN(t)) return { ok: false, error: "Ungültiges Enddatum." };
    if (t <= Date.now()) return { ok: false, error: "Das Enddatum muss in der Zukunft liegen." };
    closesAt = new Date(t).toISOString();
  }
  return { ok: true, value: { question, options: unique, multiple: p.multiple === true, anonymous: p.anonymous === true, closesAt } };
}

export function validateFile(name: unknown, size: unknown): Validated<{ name: string; size: number }> {
  if (typeof name !== "string" || !name.trim()) return { ok: false, error: "Dateiname fehlt." };
  if (typeof size !== "number" || !Number.isFinite(size) || size <= 0) return { ok: false, error: "Ungültige Dateigrösse." };
  if (size > COMM_MAX_FILE_BYTES) return { ok: false, error: "Die Datei ist grösser als 25 MB." };
  return { ok: true, value: { name: name.trim().slice(0, 200), size } };
}

export function safeFileName(name: string): string {
  const cleaned = name.normalize("NFKD").replace(/[^\w.\-]+/g, "_").replace(/_+/g, "_").replace(/^[_.]+/, "");
  return (cleaned || "datei").slice(0, 120);
}

export function toggleEmoji(userIds: string[], userId: string): string[] {
  return userIds.includes(userId) ? userIds.filter((u) => u !== userId) : [...userIds, userId];
}

export function pollClosed(poll: { closed: boolean; closesAt: string | null }, now = Date.now()): boolean {
  if (poll.closed) return true;
  return poll.closesAt !== null && Date.parse(poll.closesAt) <= now;
}
