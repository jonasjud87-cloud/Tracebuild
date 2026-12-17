/** Höchstlänge der kodierten Werte eines `.in()`: Gateways lehnen URLs ab etwa 8 KB ab. */
export const MAX_IN_CHARS = 4_000;

/** Werte für `.in()` in Blöcke teilen, gemessen an der Länge in der URL. Ein einzelner zu langer Wert bildet einen eigenen Block. Rein. */
export function chunkForIn(values: readonly string[], maxChars = MAX_IN_CHARS): string[][] {
  const out: string[][] = [];
  let size = 0;
  for (const v of values) {
    // supabase-js setzt Werte mit Sonderzeichen in Anführungszeichen und trennt mit Komma (%2C).
    const len = new URLSearchParams({ v: `"${v}",` }).toString().length - 2;
    if (!out.length || size + len > maxChars) {
      out.push([]);
      size = 0;
    }
    out[out.length - 1].push(v);
    size += len;
  }
  return out;
}

/** Alle Zeilen seitenweise lesen. PostgREST kappt sonst still bei max_rows (1000). Rein. */
export const PAGE_SIZE = 1000;
const MAX_PAGES = 100;

/** `page` muss stabil sortieren (z. B. nach id). Unvollständig heisst Fehler, nie eine zu kleine Summe. */
export async function fetchAllRows<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; i < MAX_PAGES; i++) {
    const { data, error } = await page(i * PAGE_SIZE, (i + 1) * PAGE_SIZE - 1);
    if (error) throw new Error(error.message);
    const rows = data ?? [];
    out.push(...rows);
    if (rows.length < PAGE_SIZE) return out;
  }
  throw new Error("Zu viele Zeilen");
}
