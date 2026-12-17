"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { OverviewData } from "@/lib/admin-overview/types";
import { formatInt, formatMoney, resolveCurrency } from "./format";

function useCount(target: number) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setValue(target);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / 900);
      setValue(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return value;
}

const dayLabel = (iso: string) => {
  const [, m, d] = iso.slice(0, 10).split("-");
  return d && m ? `${d}.${m}.` : iso;
};

// Ein Balken pro Tag: auch einzelne Analysen bleiben lesbar
function DayChart({ points }: { points: { date: string; count: number }[] }) {
  const [active, setActive] = useState<number | null>(null);
  if (points.length === 0) return null;
  const max = Math.max(1, ...points.map((p) => p.count));
  const total = points.reduce((n, p) => n + p.count, 0);
  const hit = active === null ? null : points[active];
  return (
    <div className="tba-ck__chart">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2>Analysen pro Tag</h2>
        <p aria-live="polite">
          {hit ? <><strong>{hit.count}</strong> am {dayLabel(hit.date)}</> : <><strong>{total}</strong> in den letzten {points.length} Tagen</>}
        </p>
      </div>
      <div className="tba-ck__chart__plot" onMouseLeave={() => setActive(null)}>
        <span className="tba-ck__chart__max" aria-hidden="true">{max}</span>
        {points.map((p, i) => (
          <button key={p.date} type="button" aria-label={`${dayLabel(p.date)}: ${p.count} Analysen`} onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)} onBlur={() => setActive(null)} className="tba-ck__chart__day">
            <span className={p.count ? "tba-ck__chart__bar" : "tba-ck__chart__bar tba-ck__chart__bar--empty"} style={p.count ? { height: `${(p.count / max) * 100}%`, animationDelay: `${i * 15}ms` } : undefined} />
          </button>
        ))}
      </div>
      <div className="tba-ck__chart__axis" aria-hidden="true">
        <span>{dayLabel(points[0].date)}</span>
        <span>{dayLabel(points[Math.floor((points.length - 1) / 2)].date)}</span>
        <span>{dayLabel(points[points.length - 1].date)}</span>
      </div>
    </div>
  );
}

function Figure({ label, value, format, change, lowerIsBetter, href }: {
  label: string; value: number | null; format: (n: number) => string; change?: number | null; lowerIsBetter?: boolean; href: string;
}) {
  const shown = useCount(value ?? 0);
  const trend = typeof change === "number" && Number.isFinite(change) && Math.round(change) !== 0 ? Math.round(change) : null;
  return (
    <Link href={href} className="tba-kpi">
      <span className="tba-kpi__label">{label}</span>
      <span className="tba-kpi__value">{value === null ? "–" : format(shown)}</span>
      {trend === null ? (
        <span className="tba-kpi__trend">Ansehen</span>
      ) : (
        <span className="tba-kpi__trend">
          <b className={(trend > 0) !== !!lowerIsBetter ? "is-good" : "is-bad"}>{trend > 0 ? "+" : "−"}{Math.abs(trend)}%</b> zur Vorperiode
        </span>
      )}
    </Link>
  );
}

export default function Cockpit({ data, busy, onRefresh }: { data: OverviewData | null; busy: boolean; onRefresh: () => void }) {
  const cur = resolveCurrency(data?.currency);
  const missing = new Set(data?.unavailable ?? []);
  const pick = (v: number | undefined, ...keys: string[]) => (v === undefined || keys.some((k) => missing.has(k)) ? null : v);
  const int = (n: number) => formatInt(Math.round(n));
  return (
    <section aria-label="Cockpit" className="tba-ck">
      <div className="tba-ck__head">
        <div>
          <h1>Cockpit</h1>
          {data && <p>Stand {new Date(data.generatedAt).toLocaleString("de-CH", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })}</p>}
        </div>
        <button type="button" onClick={onRefresh} aria-busy={busy} className="tba-ck__refresh">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" className={busy ? "motion-safe:animate-spin" : ""} aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.6-5.9M20 4v5h-5" /></svg>
          Aktualisieren
        </button>
      </div>
      <div className="tba-ck__kpis">
        <Figure label="Analysen in 30 Tagen" href="/admin/analyses#alle" value={pick(data?.kpis.analyses30d.value, "analysesCount")} format={int} change={data?.kpis.analyses30d.changePct} />
        <Figure label="Aktive Organisationen" href="/admin/manage?view=Betrieb" value={pick(data?.kpis.activeOrgs.value, "orgs", "analyses")} format={int} change={data?.kpis.activeOrgs.changePct} />
        <Figure label="Aktive Nutzer" href="/admin/manage?view=Support" value={pick(data?.kpis.activeUsers.value, "activeUsers", "orgs")} format={int} />
        <Figure label="API-Kosten im Monat" href="/admin/manage?view=Finanzen" value={pick(data?.kpis.cost.valueUsd, "analyses", "chat", "norms")} format={(n) => formatMoney(n, cur)} change={data?.kpis.cost.changePct} lowerIsBetter />
      </div>
      <DayChart points={data?.series.slice(-30) ?? []} />
    </section>
  );
}
