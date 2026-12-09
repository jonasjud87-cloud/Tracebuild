"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import PortalIcon from "@/components/portal/PortalIcon";
import { PHASES, type ProductPhase, type ProductSummary } from "@/lib/products/types";
import { productsApi } from "./api";
import { formatDate } from "./format";
import styles from "./products.module.css";

type PhaseFilter = "alle" | ProductPhase;

export default function ProductsOverview() {
  const [products, setProducts] = useState<ProductSummary[] | null>(null);
  const [canEdit, setCanEdit] = useState(false);
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [tagline, setTagline] = useState("");
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState("");
  const [phase, setPhase] = useState<PhaseFilter>("alle");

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

  const today = new Date().toISOString().slice(0, 10);
  const all = useMemo(() => products ?? [], [products]);

  const stats = useMemo(() => {
    const open = all.reduce((n, p) => n + p.milestonesOpen, 0);
    const done = all.reduce((n, p) => n + p.milestonesDone, 0);
    const overdue = all.reduce((n, p) => n + p.upcoming.filter((m) => m.dueDate && m.dueDate < today).length, 0);
    const people = new Set(all.flatMap((p) => p.team.map((t) => t.userId))).size;
    const active = all.filter((p) => p.phase === "beta" || p.phase === "live").length;
    return { total: all.length, active, open, done, overdue, people };
  }, [all, today]);

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of all) map.set(p.phase, (map.get(p.phase) ?? 0) + 1);
    return map;
  }, [all]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return all.filter((p) => (phase === "alle" || p.phase === phase) && (!needle || `${p.name} ${p.tagline}`.toLowerCase().includes(needle)));
  }, [all, q, phase]);

  const upcoming = useMemo(
    () =>
      all
        .flatMap((p) => p.upcoming.map((m) => ({ ...m, product: p })))
        .sort((a, b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999"))
        .slice(0, 8),
    [all],
  );

  return (
    <div className={styles.wrap}>
      <div className={styles.head}>
        <div>
          <h1 className={styles.title}>Produkte</h1>
          <p className={styles.lead}>Übersicht, Status und Entwicklung aller Tracebuild-Produkte.</p>
        </div>
        {canEdit && (
          <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => setAdding((v) => !v)}>
            {adding ? "Abbrechen" : "Produkt hinzufügen"}
          </button>
        )}
      </div>

      {adding && (
        <div className={`${styles.form} ${styles.formTop}`} style={{ marginTop: 20, maxWidth: 560 }}>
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

      <div className={styles.stack}>
        {!products && !error && <div className={styles.skeleton} />}

        {products && (
          <>
            <div className={styles.kpiRow}>
              <div className={styles.kpiCard}>
                <span className={styles.kpiIcon}><PortalIcon name="box" /></span>
                <div className={styles.kpiBody}><div className={styles.kpiLabel}>Produkte</div><div className={styles.kpiValue}>{stats.total}</div><div className={styles.kpiSub}>{stats.active} im Einsatz</div></div>
              </div>
              <div className={styles.kpiCard}>
                <span className={styles.kpiIcon}><PortalIcon name="calendar" /></span>
                <div className={styles.kpiBody}><div className={styles.kpiLabel}>Offene Meilensteine</div><div className={styles.kpiValue}>{stats.open}</div><div className={styles.kpiSub} data-tone={stats.overdue ? "bad" : undefined}>{stats.overdue ? `${stats.overdue} überfällig` : "keiner überfällig"}</div></div>
              </div>
              <div className={styles.kpiCard}>
                <span className={styles.kpiIcon}><PortalIcon name="check" /></span>
                <div className={styles.kpiBody}><div className={styles.kpiLabel}>Erledigte Meilensteine</div><div className={styles.kpiValue}>{stats.done}</div><div className={styles.kpiSub}>{stats.open + stats.done ? `${Math.round((stats.done / (stats.open + stats.done)) * 100)} % der Roadmap` : "noch keine erfasst"}</div></div>
              </div>
              <div className={styles.kpiCard}>
                <span className={styles.kpiIcon}><PortalIcon name="users" /></span>
                <div className={styles.kpiBody}><div className={styles.kpiLabel}>Beteiligte Personen</div><div className={styles.kpiValue}>{stats.people}</div><div className={styles.kpiSub}>über alle Produkte</div></div>
              </div>
            </div>

            <section className={styles.table}>
              <div className={styles.toolbar}>
                <input className={styles.search} type="search" placeholder="Produkt suchen" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Produkt suchen" />
                <div className={styles.chips}>
                  <button type="button" className={styles.chipBtn} data-active={phase === "alle"} onClick={() => setPhase("alle")}>Alle <span className={styles.chipCount}>{all.length}</span></button>
                  {PHASES.filter((p) => counts.get(p.value)).map((p) => (
                    <button key={p.value} type="button" className={styles.chipBtn} data-active={phase === p.value} onClick={() => setPhase(p.value)}>{p.label} <span className={styles.chipCount}>{counts.get(p.value)}</span></button>
                  ))}
                </div>
              </div>

              <div className={styles.tHead}>
                <span>Produkt</span><span>Phase</span><span>Version</span><span>Meilensteine</span><span>Team</span><span>Letztes Update</span><span />
              </div>
              {filtered.length === 0 && <div className={styles.tEmpty}>{all.length === 0 ? "Noch keine Produkte angelegt." : "Keine Produkte für diesen Filter."}</div>}
              {filtered.map((p) => {
                const total = p.milestonesOpen + p.milestonesDone;
                return (
                  <div key={p.id} className={`${styles.tRow} ${styles.tRowImg}`}>
                    <Link href={`/portal/produkte/${p.slug}`} className={styles.tProduct} data-keep="true">
                      <span className={styles.tLogo}><PortalIcon name="box" /></span>
                      <span style={{ minWidth: 0 }}>
                        <div className={styles.tName}>{p.name}</div>
                        {p.tagline && <div className={styles.tTag}>{p.tagline}</div>}
                      </span>
                    </Link>
                    <div className={styles.tCell}><span className={styles.badge} data-phase={p.phase}>{PHASES.find((x) => x.value === p.phase)?.label}</span></div>
                    <div className={styles.tCell}>{p.lastRelease?.version ?? (p.version || "–")}</div>
                    <div className={styles.tCell}>
                      {total ? (
                        <>
                          <span>{p.milestonesDone} von {total} erledigt</span>
                          <div className={styles.mini}><div className={styles.miniBar} style={{ width: `${(p.milestonesDone / total) * 100}%` }} /></div>
                        </>
                      ) : <span className={styles.tMuted}>–</span>}
                    </div>
                    <div className={styles.tCell}>
                      {p.team.length ? (
                        <div className={styles.avatars}>
                          {p.team.slice(0, 4).map((t) => <span key={t.userId} className={styles.avatar} style={{ background: t.color }} title={`${t.name} · ${t.role}`}>{t.initials}</span>)}
                        </div>
                      ) : <span className={styles.tMuted}>–</span>}
                    </div>
                    <div className={`${styles.tCell} ${styles.tMuted}`}>{p.lastRelease ? formatDate(p.lastRelease.releasedAt) : "–"}</div>
                    <div className={styles.tActions} data-keep="true">
                      <Link href={`/portal/produkte/${p.slug}`} className={`${styles.btn} ${styles.btnPrimary} ${styles.btnSmall}`}>Produkt öffnen</Link>
                    </div>
                  </div>
                );
              })}
            </section>

            <section className={styles.roadPanel}>
              <div className={styles.roadHead}>
                <h2 className={styles.roadTitle}>Roadmap</h2>
                <span className={styles.roadSub}>Nächste Meilensteine über alle Produkte</span>
              </div>
              {upcoming.length === 0 ? (
                <div className={styles.roadEmpty}><PortalIcon name="calendar" />Keine offenen Meilensteine. Neue legst du auf der jeweiligen Produktseite an.</div>
              ) : (
                <ul className={styles.roadGrid}>
                  {upcoming.map((m) => (
                    <li key={m.id}>
                      <Link href={`/portal/produkte/${m.product.slug}`} className={styles.roadCard}>
                        <span className={styles.roadDot} data-s={m.status}><PortalIcon name={m.status === "in_arbeit" ? "trend" : "calendar"} /></span>
                        <span className={styles.roadBody}>
                          <div className={styles.roadName}>{m.title}</div>
                          <div className={styles.roadWho}>{m.product.name}{m.status === "in_arbeit" ? " · In Arbeit" : ""}</div>
                        </span>
                        <span className={styles.datePill} data-late={!!m.dueDate && m.dueDate < today}>{m.dueDate ? formatDate(m.dueDate) : "ohne Termin"}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}
