"use client";

import { useMemo, useState } from "react";
import AdminNormRow from "./AdminNormRow";
import { inputCls, type AdminNorm } from "./admin-norm-types";
import { groupLabel } from "./norm-watch-groups";

interface Props {
  norms: AdminNorm[];
  loading: boolean;
  promotingId: string | null;
  onPromote: (id: string) => void;
  onDelete: (id: string) => void;
}

interface OrgGroup {
  key: string;
  name: string;
  norms: AdminNorm[];
}

export default function AdminOrgNorms({ norms, loading, promotingId, onPromote, onDelete }: Props) {
  const [search, setSearch] = useState("");
  const needle = search.trim().toLowerCase();

  const groups = useMemo<OrgGroup[]>(() => {
    const map = new Map<string, OrgGroup>();
    for (const n of norms) {
      if (!n.org_id) continue;
      const name = n.org_name ?? "Unbekannte Organisation";
      const matches =
        !needle ||
        name.toLowerCase().includes(needle) ||
        n.title?.toLowerCase().includes(needle) ||
        n.category.toLowerCase().includes(needle) ||
        n.jurisdiction_name?.toLowerCase().includes(needle);
      if (!matches) continue;
      const group = map.get(n.org_id) ?? { key: n.org_id, name, norms: [] };
      group.norms.push(n);
      map.set(n.org_id, group);
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, "de"));
  }, [norms, needle]);

  return (
    <div className="space-y-4">
      <p className="text-sm text-[#5f5f64]">
        Normen, die Organisationen selbst hochgeladen haben. Sie gelten nur für die jeweilige Organisation. Mit «Für alle Organisationen freigeben» wird eine
        Norm plattformweit.
      </p>
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Organisation, Titel oder Kategorie suchen"
        aria-label="Organisations-Normen durchsuchen"
        className={`${inputCls} sm:max-w-sm`}
      />

      {loading ? (
        <div className="space-y-2" aria-busy="true">
          {[0, 1].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-xl bg-[rgba(23,24,21,.05)] motion-reduce:animate-none" />
          ))}
        </div>
      ) : groups.length === 0 ? (
        <p className="rounded-xl border border-[rgba(23,24,21,0.08)] bg-white p-8 text-center text-sm text-[#46464a]">
          {needle ? "Keine Normen für diese Suche." : "Noch keine Normen von Organisationen."}
        </p>
      ) : (
        <div
          className="overflow-hidden rounded-2xl border border-[rgba(23,24,21,0.10)] bg-white"
          style={{ boxShadow: "0 10px 30px rgba(23,24,21,0.10)" }}
        >
          <div className="bg-[#171815] px-5 py-3 text-[13px] font-semibold uppercase tracking-wider text-[#f4efe6]">Norm</div>
          {groups.map((g) => (
            <details key={g.key} open className="group bg-white">
              <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 bg-[#ccc3b3] px-5 py-3 text-[#171815] transition-colors hover:bg-[#bfb5a3] [&::-webkit-details-marker]:hidden">
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true" className="mr-1 transition-transform group-open:rotate-90">
                  <path d="M4 2.5 7.5 6 4 9.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <h3 className="text-[15px] font-bold">{g.name}</h3>
                <span className="text-[15px] font-medium text-[#46464a]">{g.norms.length}</span>
              </summary>
              <ul className="px-5">
                {g.norms.map((n) => (
                  <li key={n.id} className="border-b border-[rgba(23,24,21,0.11)] last:border-0">
                    <p className="pt-3 text-[13px] font-semibold uppercase tracking-wider text-[#5f5f64]">
                      {groupLabel(n.jurisdiction_type, n.jurisdiction_name)}
                    </p>
                    <ul>
                      <AdminNormRow norm={n} promoting={promotingId === n.id} onPromote={onPromote} onDelete={onDelete} />
                    </ul>
                  </li>
                ))}
              </ul>
            </details>
          ))}
        </div>
      )}
    </div>
  );
}
