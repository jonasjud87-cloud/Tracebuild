/** Zeit in Europe/Zurich, ohne Abhängigkeit. Rein. */

const TZ = "Europe/Zurich";

export type ZurichParts = { year: number; month: number; day: number; hour: number; minute: number; weekday: number };

const fmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
  weekday: "short",
});

const WEEKDAYS: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

/** Wochentag 1 = Montag … 7 = Sonntag. */
export function zurichParts(d: Date): ZurichParts & { second: number } {
  const parts = Object.fromEntries(fmt.formatToParts(d).map((p) => [p.type, p.value]));
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    second: Number(parts.second),
    weekday: WEEKDAYS[parts.weekday] ?? 1,
  };
}

/** Versatz Zürich gegenüber UTC in ms zum Zeitpunkt d. */
function offsetMs(d: Date): number {
  const p = zurichParts(d);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(d.getTime() / 1000) * 1000;
}

/** Mitternacht eines Zürcher Kalendertags als UTC-Zeitpunkt. */
export function zurichMidnight(year: number, month: number, day: number): Date {
  const guess = Date.UTC(year, month - 1, day);
  const first = guess - offsetMs(new Date(guess));
  return new Date(guess - offsetMs(new Date(first)));
}

export function monthStartZurich(now: Date): Date {
  const p = zurichParts(now);
  return zurichMidnight(p.year, p.month, 1);
}

/** Montag der Zürcher Woche als YYYY-MM-DD. */
export function weekStartZurich(now: Date): string {
  const p = zurichParts(now);
  const d = new Date(Date.UTC(p.year, p.month - 1, p.day - (p.weekday - 1)));
  return d.toISOString().slice(0, 10);
}
