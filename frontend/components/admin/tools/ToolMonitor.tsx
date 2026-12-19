"use client";

import { useCallback, useState } from "react";
import type { CardState, ProviderInfo } from "@/lib/tool-monitoring/types";
import { CardError, CardSkeleton, focusRing } from "../overview/CardFrame";
import { fetchEnvelope, useResource } from "../overview/resource";
import PageHeader from "../shell/PageHeader";
import ToolCard, { CARD_URL } from "./ToolCard";

interface ListData {
  providers: ProviderInfo[];
}

const loadList = async (): Promise<ListData> => {
  const d = await fetchEnvelope<ListData>(CARD_URL, "Dienste konnten nicht geladen werden.");
  if (!d || !Array.isArray(d.providers)) throw new Error("Unerwartete Antwort.");
  return d;
};

export default function ToolMonitor() {
  const [list, reloadList, listBusy] = useResource(loadList);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [busy, setBusy] = useState<Record<string, boolean>>({});

  const onBusy = useCallback((key: string, b: boolean) => {
    setBusy(prev => (prev[key] === b ? prev : { ...prev, [key]: b }));
  }, []);

  const [states, setStates] = useState<Record<string, CardState>>({});
  const onState = useCallback((key: string, state: CardState) => {
    setStates(prev => (prev[key] === state ? prev : { ...prev, [key]: state }));
  }, []);
  const count = (state: CardState) => Object.values(states).filter(v => v === state).length;

  const loading = listBusy || Object.values(busy).some(Boolean);
  const refresh = () => {
    if (loading) return;
    // Jede Karte lädt neu mit ?fresh=1; der Server lässt das höchstens alle 30 s je Dienst durch.
    setRefreshNonce(n => n + 1);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        variant="hero"
        photo="haus2"
        overlap={false}
        title="Tools & Dienste"
        subtitle="Zustand, Nutzung, Kontingente und Kosten der externen Dienste"
        actions={
          <button type="button" onClick={refresh} aria-busy={loading} className={`tba-pill-btn ${loading ? "cursor-progress opacity-70" : ""} ${focusRing}`}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={loading ? "motion-safe:animate-spin" : ""}>
              <path d="M20 12a8 8 0 1 1-2.6-5.9" />
              <path d="M20 4v5h-5" />
            </svg>
            Aktualisieren
          </button>
        }
      />

      <p className="sr-only" role="status" aria-live="polite">
        {loading ? "Daten werden geladen" : ""}
      </p>

      {list.status === "ready" ? (
        <>
          <div className="grid grid-cols-2 gap-3 min-[900px]:grid-cols-4">
            {([["ok", "In Ordnung", "#007a3d"], ["warn", "Warnungen", "#b34700"], ["error", "Störungen", "#d90000"], ["unconfigured", "Nicht eingerichtet", "#46464a"]] as const).map(([key, label, color]) => (
              <div key={key} className="tba-glass rounded-[20px] px-5 py-4">
                <p className="text-[32px] font-extrabold leading-none tabular-nums" style={{ color: count(key) ? color : "#8c8b8e" }}>{count(key)}</p>
                <p className="mt-1.5 text-[14px] text-[var(--tba-text-2,#46464a)]">{label}</p>
              </div>
            ))}
          </div>
          <div className="tba-glass overflow-hidden rounded-2xl">
            <div aria-hidden="true" className="hidden grid-cols-[12px_220px_minmax(0,1fr)_130px_120px_140px_14px] items-center gap-x-4 bg-[#171815] px-5 py-3 text-[13px] font-semibold uppercase tracking-wider text-[#f4efe6] min-[900px]:grid">
              <span />
              <span>Dienst</span>
              <span>Zusammenfassung</span>
              <span>Auslastung</span>
              <span className="text-right">Kosten</span>
              <span className="justify-self-end">Status</span>
              <span />
            </div>
            {list.data.providers.map(p => (
              <ToolCard key={p.key} info={p} refreshNonce={refreshNonce} onBusy={onBusy} onState={onState} />
            ))}
          </div>
        </>
      ) : list.status === "error" ? (
        <CardError message={list.message} onRetry={reloadList} />
      ) : (
        <CardSkeleton rows={4} height="h-24" />
      )}
    </div>
  );
}
