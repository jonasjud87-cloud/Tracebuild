"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { PHASES, type ProductSummary } from "@/lib/products/types";
import { productsApi } from "./api";
import { formatDate } from "./format";
import LiveMetrics from "./LiveMetrics";
import styles from "./products.module.css";

export default function ProductsOverview() {
  const [products, setProducts] = useState<ProductSummary[] | null>(null);
  const [canEdit, setCanEdit] = useState(false);
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [tagline, setTagline] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await productsApi.list();
    if (res.ok) {
      setProducts(res.data.products);
      setCanEdit(res.data.canEdit);
      setError("");
    } else setError(res.error);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async () => {
    if (!name.trim() || busy) return;
    setBusy(true);
    const res = await productsApi.create({ name, tagline, phase: "idee" });
    setBusy(false);
    if (!res.ok) return setError(res.error);
    setAdding(false);
    setName("");
    setTagline("");
    await load();
  };

  return (
    <div className={styles.wrap}>
      <div className={styles.head}>
        <div>
          <p className={styles.eyebrow}>Unternehmens-Hub</p>
          <h1 className={styles.title}>Produkte</h1>
          <p className={styles.lead}>Stand, Roadmap und Team aller Tracebuild-Produkte an einem Ort.</p>
        </div>
        {canEdit && (
          <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => setAdding((v) => !v)}>
            {adding ? "Abbrechen" : "Produkt hinzufügen"}
          </button>
        )}
      </div>

      {adding && (
        <div className={styles.form} style={{ marginTop: 20, maxWidth: 560 }}>
          <label className={styles.field}>Name
            <input className={styles.input} value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className={styles.field}>Kurzbeschreibung
            <input className={styles.input} value={tagline} maxLength={160} onChange={(e) => setTagline(e.target.value)} />
          </label>
          <div><button type="button" className={`${styles.btn} ${styles.btnPrimary}`} disabled={busy || !name.trim()} onClick={create}>Anlegen</button></div>
        </div>
      )}

      {error && <p className={styles.error} style={{ marginTop: 16 }}>{error}</p>}

      <div className={styles.grid}>
        {!products && !error && [0, 1].map((i) => <div key={i} className={styles.skeleton} />)}
        {products?.map((p) => {
          const total = p.milestonesOpen + p.milestonesDone;
          return (
            <Link key={p.id} href={`/portal/produkte/${p.slug}`} className={styles.card}>
              <div className={styles.cardTop}>
                <div>
                  <h2 className={styles.name}>{p.name}</h2>
                  {p.tagline && <p className={styles.tagline}>{p.tagline}</p>}
                </div>
                <span className={styles.badge} data-phase={p.phase}>{PHASES.find((x) => x.value === p.phase)?.label}</span>
              </div>
              <div className={styles.stats}>
                <div className={styles.stat}><div className={styles.statValue}>{p.lastRelease?.version ?? (p.version || "–")}</div><div className={styles.statLabel}>Version</div></div>
                <div className={styles.stat}><div className={styles.statValue}>{total ? `${p.milestonesDone}/${total}` : "–"}</div><div className={styles.statLabel}>Meilensteine</div></div>
                <div className={styles.stat}><div className={styles.statValue}>{p.team.length || "–"}</div><div className={styles.statLabel}>Team</div></div>
              </div>
              <div className={styles.meta}>
                {p.nextMilestone && <span>Nächster Meilenstein: <b>{p.nextMilestone.title}</b>{p.nextMilestone.dueDate ? ` (${formatDate(p.nextMilestone.dueDate)})` : ""}</span>}
                {p.lastRelease && <span>Letztes Release: <b>{p.lastRelease.version}</b> am {formatDate(p.lastRelease.releasedAt)}</span>}
              </div>
              {p.team.length > 0 && (
                <div className={styles.avatars}>
                  {p.team.slice(0, 6).map((t) => (
                    <span key={t.userId} className={styles.avatar} style={{ background: t.color }} title={`${t.name} – ${t.role}`}>{t.initials}</span>
                  ))}
                </div>
              )}
            </Link>
          );
        })}
      </div>

      {products?.some((p) => p.metricsSource === "architect") && (
        <div style={{ marginTop: 12 }}>
          <LiveMetrics isAdmin={canEdit} />
        </div>
      )}
    </div>
  );
}
