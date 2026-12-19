"use client";

import { useCallback, useEffect, useState } from "react";
import type { CardResult, CardState, DataSource, Metric, ProviderInfo } from "@/lib/tool-monitoring/types";
import { CardError, CardSkeleton } from "../overview/CardFrame";
import { fetchEnvelope, useResource } from "../overview/resource";
import ProviderLogo from "./ProviderLogo";
import StatusPill from "@/components/ui/StatusPill";

export const CARD_URL = "/api/v1/admin/tool-monitoring";

const STATE_CFG: Record<CardState, { label: string; pill: string; bar: string }> = {
  ok: { label: "OK", pill: "bg-[#00a651] text-[#171815]", bar: "bg-[#00a651]" },
  warn: { label: "Warnung", pill: "bg-[#ff9500] text-[#171815]", bar: "bg-[#ff9500]" },
  error: { label: "Störung", pill: "bg-[#d90000] text-[#ffffff]", bar: "bg-[#d90000]" },
  unconfigured: { label: "Nicht eingerichtet", pill: "bg-[rgba(23,24,21,.05)] text-[#46464a]", bar: "bg-[#46464a]" },
};

const SOURCE_LABEL: Record<DataSource, string> = { api: "aus API", plan: "Planwert", db: "aus DB" };

const STATES = new Set<string>(["ok", "warn", "error", "unconfigured"]);

function isCard(d: unknown): d is CardResult {
  if (typeof d !== "object" || d === null) return false;
  const c = d as Record<string, unknown>;
  return (
    typeof c.provider === "string" &&
    typeof c.state === "string" &&
    STATES.has(c.state) &&
    Array.isArray(c.metrics) &&
    Array.isArray(c.costs) &&
    Array.isArray(c.links) &&
    Array.isArray(c.notes) &&
    typeof c.usdToChf === "number"
  );
}

function StatePill({ state }: { state: CardState }) {
  const cfg = STATE_CFG[state];
  if (state === "ok" || state === "warn" || state === "error") return <StatusPill tone={state} label={cfg.label} />;
  return <span className={`shrink-0 rounded-full px-2.5 py-1 text-[12px] font-semibold ${cfg.pill}`}>{cfg.label}</span>;
}

function SourceBadge({ source }: { source: DataSource }) {
  // Nur Planwerte kennzeichnen: alles andere kommt ohnehin direkt vom Dienst oder aus der DB.
  if (source !== "plan") return null;
  return <span className="ml-1.5 text-[12px] italic text-[var(--tba-muted,#5f5f64)]">{SOURCE_LABEL[source]}</span>;
}

function QuotaBar({ metric }: { metric: Metric }) {
  const q = metric.quota;
  if (!q || q.limit === null || q.limit <= 0) return null;
  const pct = Math.min(100, Math.max(0, (q.used / q.limit) * 100));
  const cfg = STATE_CFG[metric.state ?? "ok"];
  return (
    <div
      className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[rgba(23,24,21,.07)]"
      role="progressbar"
      aria-label={`${metric.label}: ${Math.round(pct)} % genutzt`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
    >
      <div className={`h-full rounded-full ${cfg.bar}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

function money(n: number, code: "USD" | "CHF"): string {
  const v = Number.isFinite(n) ? n : 0;
  return `${code} ${v.toLocaleString("de-CH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function checkedTime(iso: string): string | null {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleTimeString("de-CH", { timeZone: "Europe/Zurich", hour: "2-digit", minute: "2-digit" });
}

const H3 = "mb-2.5 text-[12px] font-bold uppercase tracking-[0.1em] text-[var(--tba-muted,#5f5f64)]";

function CardBody({ data }: { data: CardResult }) {
  const time = checkedTime(data.checkedAt);
  return (
    <div className="text-[14px]">
      {data.message && <p className="mb-4 text-[var(--tba-text,#171815)]">{data.message}</p>}

      <div className="grid gap-x-10 gap-y-5 min-[900px]:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        {data.metrics.length > 0 && (
          <div>
            <h3 className={H3}>Nutzung</h3>
            <dl className="divide-y divide-[rgba(23,24,21,.08)]">
              {data.metrics.map((m, i) => (
                <div key={`${m.label}-${i}`} className="py-2">
                  <div className="flex items-baseline justify-between gap-x-4">
                    <dt className="text-[var(--tba-text-2,#46464a)]">
                      {m.state && m.state !== "ok" && <span className={`mr-1.5 inline-block h-2 w-2 rounded-full ${STATE_CFG[m.state].bar}`} aria-hidden="true" />}
                      {m.label}
                      <SourceBadge source={m.source} />
                    </dt>
                    <dd className="min-w-0 break-words text-right font-semibold tabular-nums">
                      {m.value}
                      {m.state && m.state !== "ok" && <span className="sr-only"> ({STATE_CFG[m.state].label})</span>}
                    </dd>
                  </div>
                  <QuotaBar metric={m} />
                  {m.hint && <p className="mt-1 text-[12px] text-[var(--tba-muted,#5f5f64)]">{m.hint}</p>}
                </div>
              ))}
            </dl>
          </div>
        )}

        <div className="space-y-5">
          {data.costs.length > 0 && (
            <div>
              <h3 className={H3}>Kosten</h3>
              <ul className="divide-y divide-[rgba(23,24,21,.08)]">
                {data.costs.map((c, i) => (
                  <li key={`${c.label}-${i}`} className="flex items-baseline justify-between gap-x-4 py-2">
                    <span className="text-[var(--tba-text-2,#46464a)]">
                      {c.label}
                      <SourceBadge source={c.source} />
                      {c.note && <span className="block text-[12px]">{c.note}</span>}
                    </span>
                    <span className="text-right font-semibold tabular-nums">
                      {money(c.usd * data.usdToChf, "CHF")}
                      <span className="block text-[12px] font-normal text-[var(--tba-muted,#5f5f64)]">{money(c.usd, "USD")}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {data.notes.length > 0 && (
            <div>
              <h3 className={H3}>Hinweise</h3>
              <ul className="space-y-1.5 text-[13px] text-[var(--tba-text-2,#46464a)]">
                {data.notes.map((n, i) => <li key={i}>{n}</li>)}
              </ul>
            </div>
          )}
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        {data.links.map(l => (
          <a key={l.href + l.label} href={l.href} target="_blank" rel="noopener noreferrer" className="rounded-full border border-[rgba(23,24,21,.2)] px-3.5 py-1.5 text-[13px] font-semibold transition-colors hover:border-[#171815] hover:bg-[#171815] hover:text-white">
            {l.label}
          </a>
        ))}
        {time && (
          <span className="ml-auto text-[12px] text-[var(--tba-muted,#5f5f64)]">
            Geprüft um {time}{data.cached ? " (Zwischenspeicher)" : ""}
          </span>
        )}
      </div>
    </div>
  );
}

// Kurzfassung für die zugeklappte Zeile: Meldung oder die ersten zwei Werte
function summary(data: CardResult): string {
  return data.message ?? data.metrics.slice(0, 2).map(m => `${m.label}: ${m.value}`).join(", ");
}

// Höchste Auslastung eines Kontingents in Prozent
function peak(data: CardResult): number | null {
  const all = data.metrics.flatMap(m => (m.quota && m.quota.limit ? [(m.quota.used / m.quota.limit) * 100] : []));
  return all.length ? Math.min(100, Math.round(Math.max(...all))) : null;
}

export default function ToolCard({ info, refreshNonce, onBusy, onState }: {
  info: ProviderInfo; refreshNonce: number; onBusy: (key: string, busy: boolean) => void; onState: (key: string, state: CardState) => void;
}) {
  const load = useCallback(async () => {
    const url = `${CARD_URL}/${encodeURIComponent(info.key)}${refreshNonce > 0 ? "?fresh=1" : ""}`;
    const d = await fetchEnvelope<CardResult>(url, `${info.title} konnte nicht geprüft werden.`);
    if (!isCard(d)) throw new Error("Unerwartete Antwort.");
    return d;
  }, [info.key, info.title, refreshNonce]);
  const [res, retry, busy] = useResource(load);
  const [toggled, setToggled] = useState<boolean | null>(null);

  const data = res.status === "ready" ? res.data : null;
  const state: CardState | null = data ? data.state : res.status === "error" ? "error" : null;
  // Probleme sind von selbst offen
  const open = toggled ?? (state === "error" || state === "warn");

  useEffect(() => {
    onBusy(info.key, busy);
  }, [busy, info.key, onBusy]);

  useEffect(() => {
    if (state) onState(info.key, state);
  }, [state, info.key, onState]);

  const used = data ? peak(data) : null;
  const usd = data ? data.costs.reduce((sum, c) => sum + c.usd, 0) : 0;

  return (
    <section className="border-b border-[rgba(23,24,21,.11)] last:border-b-0">
      <h2>
        <button type="button" aria-expanded={open} onClick={() => setToggled(!open)}
          className="grid w-full grid-cols-[12px_minmax(0,1fr)_auto_14px] items-center gap-x-4 px-5 py-4 text-left transition-colors hover:bg-[#f7f4ee] min-[900px]:grid-cols-[12px_220px_minmax(0,1fr)_130px_120px_140px_14px]">
          <span className={`h-3 w-3 rounded-full ${state ? STATE_CFG[state].bar : "animate-pulse bg-[#ccc3b3]"}`} aria-hidden="true" />
          <span className="flex min-w-0 items-center gap-3">
            <ProviderLogo provider={info.key} />
            <span className="truncate text-[16px] font-bold">{info.title}</span>
          </span>
          <span className="hidden truncate text-[14px] text-[var(--tba-text-2,#46464a)] min-[900px]:block">{data ? summary(data) : res.status === "error" ? res.message : "Wird geprüft"}</span>
          <span className="hidden min-[900px]:block">
            {used !== null && (
              <span className="flex items-center gap-2 text-[12px] font-semibold tabular-nums" title="Höchste Auslastung eines Kontingents">
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[rgba(23,24,21,.08)]">
                  <span className={`block h-full rounded-full ${STATE_CFG[state ?? "ok"].bar}`} style={{ width: `${used}%` }} />
                </span>
                {used} %
              </span>
            )}
          </span>
          <span className="hidden text-right text-[14px] font-semibold tabular-nums min-[900px]:block">{data && data.costs.length > 0 ? money(usd * data.usdToChf, "CHF") : ""}</span>
          <span className="justify-self-end">{state ? <StatePill state={state} /> : null}</span>
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true" className={`transition-transform duration-300 ${open ? "rotate-180" : ""}`}><path d="M3 5l4 4 4-4" /></svg>
        </button>
      </h2>
      <div className={`tba-fold ${open ? "tba-fold--open" : ""}`}>
        <div>
          <div className="px-5 pb-5 pt-1 min-[900px]:pl-12">
            {data ? <CardBody data={data} /> : res.status === "error" ? <CardError message={res.message} onRetry={retry} /> : <CardSkeleton rows={3} />}
          </div>
        </div>
      </div>
    </section>
  );
}
