/** Fehler der Automationen: nur bekannte Meldungen nach aussen, nie Rohantworten oder Geheimnisse. */
import type { Env } from "./types";

export const MAX_ERROR = 300;
export const UNEXPECTED = "Unerwarteter Fehler";

/** Bekannter Fehler mit kurzer deutscher Meldung, die gespeichert und angezeigt werden darf. */
export class AutomationError extends Error {
  readonly status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "AutomationError";
    this.status = status;
  }
}

/** Kürzt nach Zeichen statt UTF-16-Einheiten, damit kein halbes Zeichen in der Datenbank landet. */
export function clip(text: string, max: number): string {
  const chars = Array.from(text);
  return chars.length <= max ? text : chars.slice(0, max).join("");
}

export function safeMessage(e: unknown, secretNames: readonly string[], env: Env): string {
  if (!(e instanceof AutomationError)) return UNEXPECTED;
  let msg = e.message;
  for (const name of secretNames) {
    const value = env[name]?.trim();
    if (value) msg = msg.split(value).join("***");
  }
  return clip(msg, MAX_ERROR);
}
