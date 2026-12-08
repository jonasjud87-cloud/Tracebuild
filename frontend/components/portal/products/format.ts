export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("de-CH", { day: "2-digit", month: "2-digit", year: "numeric" });
}

export function formatChf(v: number): string {
  return `CHF ${v.toLocaleString("de-CH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatUsd(v: number): string {
  return `USD ${v.toLocaleString("de-CH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function deltaOf(pct: number | null): { text: string; dir: "up" | "down" | "flat" } {
  if (pct === null || !Number.isFinite(pct)) return { text: "kein Vergleich", dir: "flat" };
  if (Math.abs(pct) < 0.5) return { text: "unverändert zum Vormonat", dir: "flat" };
  return { text: `${pct > 0 ? "+" : ""}${pct.toFixed(0)} % zum Vormonat`, dir: pct > 0 ? "up" : "down" };
}
