"use client";

import { ACTION_LABELS, EMPTY_FILTERS } from "./types";
import type { AuditFilterState, OrgOption } from "./types";

const FIELD =
  "h-[42px] w-full rounded-xl border border-[#8c8b8e] bg-white px-3 text-sm text-[#171815] placeholder:text-[#5f5f64] focus:border-[#171815] focus:outline-none focus:ring-2 focus:ring-[rgba(204,195,179,.55)]";

const RANGES: { label: string; days: number | null }[] = [
  { label: "Heute", days: 0 },
  { label: "7 Tage", days: 6 },
  { label: "30 Tage", days: 29 },
  { label: "Alles", days: null },
];

/** Lokales Datum als JJJJ-MM-TT, wie es das Datumsfeld liefert. */
function isoDay(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function Label({ text, children }: { text: string; children: React.ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-sm text-[#5f5f64]">{text}</span>
      {children}
    </label>
  );
}

interface Props {
  value: AuditFilterState;
  orgs: OrgOption[];
  exporting: boolean;
  canExport: boolean;
  onChange: (next: AuditFilterState) => void;
  onExport: () => void;
}

export default function AuditFilters({ value, orgs, exporting, canExport, onChange, onExport }: Props) {
  const set = (patch: Partial<AuditFilterState>) => onChange({ ...value, ...patch });
  const dirty = JSON.stringify(value) !== JSON.stringify(EMPTY_FILTERS);
  const rangeActive = (days: number | null) =>
    days === null ? !value.from && !value.to : value.from === isoDay(days) && value.to === isoDay(0);

  return (
    <div className="rounded-[24px] border border-[rgba(23,24,21,0.08)] bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Zeitraum" className="flex flex-wrap gap-1 rounded-xl bg-[#f4efe6] p-1">
          {RANGES.map(r => (
            <button
              key={r.label}
              type="button"
              aria-pressed={rangeActive(r.days)}
              onClick={() => set(r.days === null ? { from: "", to: "" } : { from: isoDay(r.days), to: isoDay(0) })}
              className={`rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-colors ${rangeActive(r.days) ? "bg-[#171815] text-white" : "text-[#46464a] hover:bg-white"}`}
            >
              {r.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onExport}
          disabled={exporting || !canExport}
          className="h-[42px] rounded-xl bg-[#171815] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#2e2e30] disabled:pointer-events-none disabled:opacity-40"
        >
          {exporting ? "Exportiere…" : "CSV exportieren"}
        </button>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 min-[1200px]:grid-cols-3">
        <Label text="Suche">
          <input type="search" value={value.q} maxLength={80} onChange={e => set({ q: e.target.value })} placeholder="E-Mail oder Aktion" className={FIELD} />
        </Label>
        <Label text="Organisation">
          <select value={value.org} onChange={e => set({ org: e.target.value })} className={FIELD}>
            <option value="">Alle Organisationen</option>
            <option value="none">Plattform (ohne Organisation)</option>
            {orgs.map(o => (
              <option key={o.id} value={o.id}>{o.name}</option>
            ))}
          </select>
        </Label>
        <Label text="Aktion">
          <select value={value.action} onChange={e => set({ action: e.target.value })} className={FIELD}>
            <option value="">Alle Aktionen</option>
            {Object.entries(ACTION_LABELS).map(([k, label]) => (
              <option key={k} value={k}>{label}</option>
            ))}
          </select>
        </Label>
        <Label text="Akteur">
          <input value={value.actor} maxLength={120} onChange={e => set({ actor: e.target.value })} placeholder="Teil der E-Mail" className={FIELD} />
        </Label>
        <Label text="Von">
          <input type="date" value={value.from} max={value.to || undefined} onChange={e => set({ from: e.target.value })} className={FIELD} />
        </Label>
        <Label text="Bis">
          <input type="date" value={value.to} min={value.from || undefined} onChange={e => set({ to: e.target.value })} className={FIELD} />
        </Label>
      </div>

      {dirty && (
        <button type="button" onClick={() => onChange(EMPTY_FILTERS)} className="mt-3 text-[13px] font-semibold text-[#171815] underline underline-offset-4">
          Filter zurücksetzen
        </button>
      )}
    </div>
  );
}
