"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import PortalIcon from "@/components/portal/PortalIcon";
import { PHASES, type ProductPhase, type ProductSummary } from "@/lib/products/types";
import { productsApi } from "./api";
import { formatDate } from "./format";
import styles from "./products.module.css";

const STEPS: { phase: ProductPhase; label: string }[] = [
  { phase: "idee", label: "Idee" },
  { phase: "entwicklung", label: "Entwicklung" },
  { phase: "beta", label: "Beta / Pilot" },
  { phase: "live", label: "Live" },
];

function OpenButton({ href, label }: { href: string; label: string }) {
  if (!href) return null;
  const cls = `${styles.btn} ${styles.btnPrimary}`;
  return href.startsWith("/")
    ? <Link href={href} className={cls}>{label}</Link>
    : <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>{label}</a>;
}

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

  const today = new Date().toISOString().slice(0, 10);

  const stats = useMemo(() => {
    const list = products ?? [];
    const open = list.reduce((n, p) => n + p.milestonesOpen, 0);
    const done = list.reduce((n, p) => n + p.milestonesDone, 0);
    const overdue = list.reduce((n, p) => n + p.upcoming.filter((m) => m.dueDate && m.dueDate < today).length, 0);
    const people = new Set(list.flatMap((p) => p.team.map((t) => t.userId))).size;
    const active = list.filter((p) => p.phase === "beta" || p.phase === "live").length;
    return { total: list.length, active, open, done, overdue, people };
  }, [products, today]);

  const upcoming = useMemo(
    () =>
      (products ?? [])
        .flatMap((p) => p.upcoming.map((m) => ({ ...m, product: p })))
        .sort((a, b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999"))
        .slice(0, 6),
    [products],
  );

  const maxIdx = Math.max(-1, ...(products ?? []).map((p) => STEPS.findIndex((s) => s.phase === p.phase)));

  return (
    <div className={styles.wrap}>
      <div className={styles.head}>
        <div>
          <p className={styles.eyebrow}>Unternehmens-Hub</p>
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

      <div className={styles.stack}>
        {!products && !error && <div className={styles.skeleton} />}
        {products?.length === 0 && <p className={styles.empty}>Noch keine Produkte angelegt.</p>}

        {products?.map((p) => (
          <article key={p.id} className={styles.hero}>
            <div className={styles.heroMain}>
              <span className={styles.logoTile}><PortalIcon name="box" /></span>
              <div className={styles.heroText}>
                <div className={styles.nameRow}>
                  <h2 className={styles.name}>{p.name}</h2>
                  <span className={styles.badge} data-phase={p.phase}>{PHASES.find((x) => x.value === p.phase)?.label}</span>
                </div>
                {p.tagline && <p className={styles.tagline}>{p.tagline}</p>}
                <div className={styles.heroActions}>
                  <OpenButton href={p.appUrl} label="Produkt öffnen" />
                  <Link href={`/portal/produkte/${p.slug}`} className={styles.btn}>Details</Link>
                </div>
              </div>
            </div>
            <div className={styles.heroStats}>
              <div className={styles.heroStat}><div className={styles.heroStatLabel}>Version</div><div className={styles.heroStatValue}>{p.lastRelease?.version ?? (p.version || "–")}</div></div>
              <div className={styles.heroStat}><div className={styles.heroStatLabel}>Team</div><div className={styles.heroStatValue}>{p.team.length || "–"}</div></div>
              <div className={styles.heroStat}><div className={styles.heroStatLabel}>Letztes Update</div><div className={styles.heroStatValue}>{p.lastRelease ? formatDate(p.lastRelease.releasedAt) : "–"}</div></div>
            </div>
          </article>
        ))}

        {products && products.length > 0 && (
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

            <div className={styles.duo}>
              <section className={styles.panel}>
                <div className={styles.panelHead}><h2 className={styles.panelTitle}>Produktentwicklung</h2></div>
                <div className={styles.steps}>
                  {STEPS.map((s, i) => {
                    const here = products.filter((p) => p.phase === s.phase);
                    const state = here.length ? "active" : i < maxIdx ? "reached" : "planned";
                    return (
                      <div key={s.phase} className={styles.step} data-state={state}>
                        <span className={styles.dot}>{state !== "planned" && <PortalIcon name="check" />}</span>
                        <span className={styles.stepName}>{s.label}</span>
                        <span className={styles.stepNote}>{here.length ? here.map((p) => p.name).join(", ") : "–"}</span>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className={styles.panel}>
                <div className={styles.panelHead}><h2 className={styles.panelTitle}>Roadmap <small>(nächste Meilensteine)</small></h2></div>
                {upcoming.length === 0 ? <p className={styles.empty}>Keine offenen Meilensteine.</p> : (
                  <ul className={styles.road}>
                    {upcoming.map((m) => (
                      <li key={m.id}>
                        <Link href={`/portal/produkte/${m.product.slug}`} className={styles.roadItem}>
                          <span className={styles.roadLeft}>
                            <span className={styles.check} data-s={m.status} />
                            <span style={{ minWidth: 0 }}>
                              <div className={styles.roadTitle}>{m.title}</div>
                              <div className={styles.roadProduct}>{m.product.name}</div>
                            </span>
                          </span>
                          <span className={styles.roadDate} data-late={!!m.dueDate && m.dueDate < today}>{m.dueDate ? formatDate(m.dueDate) : "ohne Termin"}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
