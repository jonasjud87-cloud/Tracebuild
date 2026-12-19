"use client";

import { useMemo, useState } from "react";
import AdminNormRow from "./AdminNormRow";
import AdminNormUpload from "./AdminNormUpload";
import DigestInline from "./DigestInline";
import DigestSummaryBar from "./DigestSummaryBar";
import { inputCls, type AdminNorm } from "./admin-norm-types";
import {
  EMPTY_LIBRARY_FILTER,
  cantonsOf,
  filterLibrary,
  groupTone,
  levelCounts,
  type CareFilter,
  type DigestFilter,
  type LevelFilter,
  type LibraryFilter,
} from "./library-filter";
import { CANTON_NAMES, groupByJurisdiction } from "./norm-watch-groups";
import type { NormDigests } from "./useNormDigests";

interface Props {
  norms: AdminNorm[];
  loading: boolean;
  watchedIds: Set<string>;
  digests: NormDigests;
  onDelete: (id: string) => void;
  onUploaded: () => void;
}

const LEVELS: { id: LevelFilter; label: string }[] = [
  { id: "all", label: "Alle" },
  { id: "national", label: "Bund" },
  { id: "cantonal", label: "Kanton" },
  { id: "municipal", label: "Gemeinde" },
];

export default function AdminNormLibrary({ norms, loading, watchedIds, digests, onDelete, onUploaded }: Props) {
  const [filter, setFilter] = useState<LibraryFilter>(EMPTY_LIBRARY_FILTER);
  const [uploadOpen, setUploadOpen] = useState(false);

  const counts = useMemo(() => levelCounts(norms), [norms]);
  const cantons = useMemo(() => cantonsOf(norms), [norms]);
  const patch = (next: Partial<LibraryFilter>) => setFilter((f) => ({ ...f, ...next }));
  const needle = filter.needle.trim();

  const groups = useMemo(() => {
    const entries = filterLibrary(norms, filter, watchedIds, digests.states).map((n) => ({
      jurisdictionType: n.jurisdiction_type,
      jurisdictionName: n.jurisdiction_name,
      norm: n,
    }));
    return groupByJurisdiction(entries);
  }, [norms, filter, watchedIds, digests.states]);

  const shown = groups.reduce((sum, g) => sum + g.items.length, 0);
  const filtered = filter.level !== "all" || filter.canton !== "" || filter.care !== "all" || filter.digest !== "all" || needle !== "";

  return (
    <div className="space-y-4">
      <DigestSummaryBar digests={digests} />

      {/* Eine Werkzeugleiste: oben Ebene und Hochladen, darunter Suche und Filter */}
      <div className="tba-glass tba-glass--flat space-y-3 rounded-[24px] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap gap-1 rounded-2xl bg-[#e9e3d8] p-1" role="tablist" aria-label="Ebene">
            {LEVELS.map((level) => {
              const selected = filter.level === level.id;
              return (
                <button
                  key={level.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => patch({ level: level.id, canton: "" })}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all ${selected ? "bg-[#171815] text-white shadow" : "text-[#171815] hover:bg-white"}`}
                >
                  {level.label}
                  <span className={`text-[13px] tabular-nums ${selected ? "text-white/75" : "text-[#5f5f64]"}`}>{counts[level.id]}</span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => setUploadOpen((v) => !v)}
            aria-expanded={uploadOpen}
            className="rounded-xl bg-[#171815] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#2e2e30]"
          >
            + Norm hochladen
          </button>
        </div>

        <div className="flex flex-col gap-2 md:flex-row md:flex-wrap md:items-center">
          <div className="min-w-0 md:min-w-[220px] md:flex-1">
            <input
              value={filter.needle}
              onChange={(e) => patch({ needle: e.target.value })}
              placeholder="Titel, Kategorie oder Ort suchen"
              aria-label="Normen durchsuchen"
              className={inputCls}
            />
          </div>
          {filter.level === "cantonal" && cantons.length > 0 && (
            <div className="md:w-48">
              <select value={filter.canton} onChange={(e) => patch({ canton: e.target.value })} aria-label="Kanton filtern" className={inputCls}>
                <option value="">Alle Kantone</option>
                {cantons.map((c) => (
                  <option key={c} value={c}>
                    {CANTON_NAMES[c] ? `${CANTON_NAMES[c]} (${c})` : c}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="md:w-56">
            <select value={filter.digest} onChange={(e) => patch({ digest: e.target.value as DigestFilter })} aria-label="Prüfauszug filtern" className={inputCls}>
              <option value="all">Alle Prüfauszüge</option>
              <option value="active">Auszug aktiv</option>
              <option value="todo">Auszug fehlt oder fehlgeschlagen</option>
              <option value="none">Ohne Auszug</option>
            </select>
          </div>
          <div className="md:w-60">
            <select value={filter.care} onChange={(e) => patch({ care: e.target.value as CareFilter })} aria-label="Pflege filtern" className={inputCls}>
              <option value="all">Jede Pflegeart</option>
              <option value="watched">Mit automatischem Abgleich</option>
              <option value="manual">Nur manuell gepflegt</option>
            </select>
          </div>
        </div>

        {filtered && (
          <p className="flex items-center gap-3 text-sm text-[#46464a]">
            {shown} von {norms.length} Normen
            <button type="button" onClick={() => setFilter(EMPTY_LIBRARY_FILTER)} className="font-semibold text-[#171815] underline underline-offset-2">
              Filter zurücksetzen
            </button>
          </p>
        )}
      </div>

      {uploadOpen && <AdminNormUpload onUploaded={onUploaded} onClose={() => setUploadOpen(false)} />}

      {loading ? (
        <div className="space-y-2" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-xl bg-[rgba(23,24,21,.05)] motion-reduce:animate-none" />
          ))}
        </div>
      ) : shown === 0 ? (
        <p className="rounded-xl border border-[rgba(23,24,21,0.08)] bg-white p-8 text-center text-sm text-[#46464a]">
          {norms.length === 0 ? "Noch keine plattformweiten Normen." : "Keine Normen für diese Auswahl."}
        </p>
      ) : (
        <div
          className="overflow-hidden rounded-2xl border border-[rgba(23,24,21,0.10)] bg-white"
          style={{ boxShadow: "0 10px 30px rgba(23,24,21,0.10)" }}
        >
          <div className="bg-[#171815] px-5 py-3 text-[13px] font-semibold uppercase tracking-wider text-[#f4efe6]">Norm</div>
          {groups.map((g) => {
            const tone = groupTone(g.label);
            return (
              <details key={g.key} open={needle ? true : !g.key.startsWith("municipal:")} className="group bg-white">
                <summary className={`flex cursor-pointer list-none flex-wrap items-center gap-2 px-5 py-3 transition-colors [&::-webkit-details-marker]:hidden ${tone.bar}`}>
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true" className="mr-1 transition-transform group-open:rotate-90">
                    <path d="M4 2.5 7.5 6 4 9.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <h3 className="text-[15px] font-bold">{g.label}</h3>
                  <span className={`text-[15px] font-medium ${tone.sub}`}>
                    {g.items.length} {g.items.length === 1 ? "Norm" : "Normen"}
                  </span>
                </summary>
                <ul className="px-5">
                  {g.items.map((entry) => {
                    const row = digests.byNorm.get(entry.norm.id);
                    return (
                      <AdminNormRow
                        key={entry.norm.id}
                        norm={entry.norm}
                        watched={watchedIds.has(entry.norm.id)}
                        onDelete={onDelete}
                        extra={row ? <DigestInline row={row} digests={digests} /> : undefined}
                      />
                    );
                  })}
                </ul>
              </details>
            );
          })}
        </div>
      )}
    </div>
  );
}
