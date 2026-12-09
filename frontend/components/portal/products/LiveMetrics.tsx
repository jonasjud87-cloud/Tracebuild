"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ARCHITECT_ADMIN_LINKS, type ProductMetrics } from "@/lib/products/types";
import { productsApi } from "./api";
import { deltaOf, formatChf, formatDate, formatUsd } from "./format";
import styles from "./products.module.css";

function Sparkline({ series }: { series: { date: string; count: number }[] }) {
  if (series.length < 2) return null;
  const max = Math.max(1, ...series.map((p) => p.count));
  const w = 600;
  const h = 72;
  const pts = series.map((p, i) => `${((i / (series.length - 1)) * w).toFixed(1)},${(h - 4 - (p.count / max) * (h - 8)).toFixed(1)}`);
  return (
    <svg className={styles.spark} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" role="img" aria-label="Analysen pro Tag">
      <polyline points={pts.join(" ")} fill="none" stroke="#8ab4e8" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

export default function LiveMetrics({ isAdmin, showLinks = true, title = "Live-Kennzahlen" }: { isAdmin: boolean; showLinks?: boolean; title?: string }) {
  const [m, setM] = useState<ProductMetrics | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    const load = async () => {
      const res = await productsApi.metrics();
      if (!alive) return;
      if (res.ok) {
        setM(res.data);
        setError("");
      } else setError(res.error);
    };
    void load();
    const t = setInterval(load, 60000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  return (
    <section className={styles.section}>
      <div className={styles.sectionHead}>
        <h2 className={styles.sectionTitle}>{title}</h2>
        {m && !m.unavailable && <span className={styles.note}>Stand {new Date(m.generatedAt).toLocaleTimeString("de-CH", { hour: "2-digit", minute: "2-digit" })}</span>}
      </div>
      {error && <p className={styles.error}>{error}</p>}
      {!m && !error && <div className={styles.skeleton} />}
      {m?.unavailable && <p className={styles.empty}>Die Live-Daten sind gerade nicht verfügbar.</p>}
      {m && !m.unavailable && (
        <>
          <div className={styles.kpis}>
            <div className={styles.kpi}>
              <div className={styles.kpiValue}>{m.analyses30d.value}</div>
              <div className={styles.kpiLabel}>Analysen (30 Tage)</div>
              <div className={styles.delta} data-dir={deltaOf(m.analyses30d.changePct).dir}>{deltaOf(m.analyses30d.changePct).text.replace("Vormonat", "Vorperiode")}</div>
            </div>
            <div className={styles.kpi}>
              <div className={styles.kpiValue}>{m.activeOrgs.value}</div>
              <div className={styles.kpiLabel}>Aktive Organisationen</div>
              <div className={styles.delta} data-dir={deltaOf(m.activeOrgs.changePct).dir}>{deltaOf(m.activeOrgs.changePct).text.replace("Vormonat", "Vorperiode")}</div>
            </div>
            <div className={styles.kpi}>
              <div className={styles.kpiValue}>{m.activeUsers}</div>
              <div className={styles.kpiLabel}>Aktive Nutzer</div>
            </div>
            {m.cost && (
              <div className={styles.kpi}>
                <div className={styles.kpiValue}>{m.cost.valueChf !== null ? formatChf(m.cost.valueChf) : formatUsd(m.cost.valueUsd)}</div>
                <div className={styles.kpiLabel}>KI-Kosten {m.cost.monthLabel}</div>
                <div className={styles.delta} data-dir={deltaOf(m.cost.changePct).dir}>{deltaOf(m.cost.changePct).text}</div>
              </div>
            )}
          </div>
          <Sparkline series={m.series} />
          {m.latest && m.latest.length > 0 && (
            <table className={styles.latest} style={{ marginTop: 18 }}>
              <thead>
                <tr><th>Projekt</th><th>Organisation</th><th>Status</th><th>Datum</th></tr>
              </thead>
              <tbody>
                {m.latest.slice(0, 5).map((a) => (
                  <tr key={a.id}><td>{a.projectName}</td><td>{a.orgName}</td><td>{a.status}</td><td>{formatDate(a.createdAt)}</td></tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
      {isAdmin && showLinks && (
        <>
          <h3 className={styles.sectionTitle} style={{ margin: "24px 0 12px" }}>Direkt zum Adminportal</h3>
          <div className={styles.adminGrid}>
            {ARCHITECT_ADMIN_LINKS.map((l) => (
              <Link key={l.href} href={l.href} className={styles.adminLink}>
                <b>{l.label}</b>
                <span>{l.hint}</span>
              </Link>
            ))}
          </div>
        </>
      )}
      {!isAdmin && <p className={styles.note}>Kosten und Adminportal sind nur für Admins sichtbar.</p>}
    </section>
  );
}
