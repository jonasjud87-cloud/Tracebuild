"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  IDEA_STATUS_LABELS,
  REGION_LABELS,
  ROUTED_LABELS,
  SEGMENT_LABELS,
  SOURCE_LABELS,
  type IdeaDetailView as Detail,
  type IdeaStatus,
  type PlanView,
} from "@/lib/ideas/types";
import { formatDate } from "@/components/portal/products/format";
import { ideasApi } from "./api";
import EditRating from "./EditRating";
import styles from "./ideas.module.css";

const POLL_MS = 10_000;
const RESUME_MIN_MS = 60_000;
/** Danach übernimmt der tägliche Tick oder ein neuer Seitenaufruf. */
const MAX_RESUMES = 5;
const ADOPTABLE: IdeaStatus[] = ["plan_fertig", "bereit_zur_ausarbeitung", "backlog"];
const EXTERNAL = { target: "_blank", rel: "noopener noreferrer nofollow" } as const;

/** Nur http(s) wird verlinkt; alles andere erscheint als Text. */
function isHttp(url: string | null): url is string {
  return !!url && /^https?:\/\//i.test(url);
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export default function IdeaDetailView({ id }: { id: string }) {
  const router = useRouter();
  const [d, setD] = useState<Detail | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const lastResume = useRef(0);
  const resumes = useRef(0);

  const load = useCallback(async () => {
    const res = await ideasApi.detail(id);
    if (res.ok) {
      setD(res.data);
      setError("");
    } else setError(res.error);
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  // Während der Ausarbeitung alle 10 s neu laden. Admins stossen eine liegengebliebene Ausarbeitung höchstens jede Minute an.
  // Nur eine fortsetzbare Stufe wird angestossen, und höchstens MAX_RESUMES Mal je Seitenaufruf.
  const openStage = d?.plan?.stage === "recherche" || d?.plan?.stage === "plan";
  const running = d?.status === "ausarbeitung" && openStage;
  const stuck = d?.status === "ausarbeitung" && !openStage;
  const resumable = running && d.me.isAdmin && d.plan?.leaseExpired === true;
  useEffect(() => {
    if (!running) return;
    const t = window.setInterval(() => {
      if (resumable && resumes.current < MAX_RESUMES && Date.now() - lastResume.current >= RESUME_MIN_MS) {
        resumes.current += 1;
        lastResume.current = Date.now();
        void ideasApi.elaborate(id);
      }
      void load();
    }, POLL_MS);
    return () => window.clearInterval(t);
  }, [running, resumable, id, load]);

  const elaborate = async () => {
    if (busy) return;
    setBusy(true);
    const res = await ideasApi.elaborate(id);
    setBusy(false);
    if (!res.ok) return setError(res.error);
    lastResume.current = Date.now();
    await load();
  };

  const adopt = async () => {
    if (busy || !window.confirm("Idee als Produkt übernehmen?")) return;
    setBusy(true);
    const res = await ideasApi.adopt(id);
    setBusy(false);
    if (!res.ok) return setError(res.error);
    router.push(`/portal/produkte/${encodeURIComponent(res.data.slug)}`);
  };

  if (!d) {
    return (
      <div className={styles.wrap}>
        <Link href="/portal/entwicklung" className={styles.back}>← Ideen-Radar</Link>
        {error ? <p className={styles.error}>{error}</p> : <div className={styles.skeleton} />}
      </div>
    );
  }

  return (
    <div className={styles.wrap}>
      <Link href="/portal/entwicklung" className={styles.back}>← Ideen-Radar</Link>
      <div className={styles.head}>
        <div>
          <p className={styles.eyebrow}>{IDEA_STATUS_LABELS[d.status]}</p>
          <h1 className={styles.title}>{d.title}</h1>
          <p className={styles.lead}>{d.summary}</p>
        </div>
        {d.me.isAdmin && (
          <div className={styles.row}>
            {(d.status === "bereit_zur_ausarbeitung" || stuck) && (
              <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} disabled={busy} onClick={() => void elaborate()}>
                Onepager erstellen
              </button>
            )}
            {ADOPTABLE.includes(d.status) && !d.productSlug && (
              <button type="button" className={styles.btn} disabled={busy} onClick={() => void adopt()}>
                Als Produkt übernehmen
              </button>
            )}
          </div>
        )}
      </div>

      <div className={styles.stack}>
        {error && <p className={styles.error}>{error}</p>}

        <section className={styles.section}>
          <div className={styles.meta}>
            {d.segment && <span className={styles.chip}>{SEGMENT_LABELS[d.segment]}</span>}
            {d.region && <span className={styles.chip}>{REGION_LABELS[d.region]}</span>}
            {d.round > 1 && <span className={styles.chip}>Runde {d.round}</span>}
            {d.status === "bereit_zur_ausarbeitung" && <span className={styles.chip}>wartet</span>}
            {running && <span className={styles.chip} data-tone="ai">läuft</span>}
            <span className={styles.chip}>erfasst {formatDate(d.createdAt)}</span>
          </div>
          <div className={styles.grid2}>
            <div>
              <p className={styles.label}>Zielgruppe</p>
              <p className={styles.text}>{d.targetGroup || "–"}</p>
            </div>
            <div>
              <p className={styles.label}>Warum jetzt</p>
              <p className={styles.text}>{d.whyNow || "–"}</p>
            </div>
          </div>
          {d.ai && (
            <div className={styles.aiBox}>
              <b>KI-Einschätzung</b> (nur Hinweis): Problem {d.ai.problem}, Markt {d.ai.markt}, Machbarkeit {d.ai.machbarkeit}
              <p className={styles.text}>{d.ai.begruendung}</p>
            </div>
          )}
          {d.productSlug && (
            <p className={styles.note} style={{ marginTop: 12 }}>
              Übernommen als <Link href={`/portal/produkte/${encodeURIComponent(d.productSlug)}`}>Produkt</Link>.
            </p>
          )}
        </section>

        <section className={styles.section}>
          <div className={styles.sectionHead}>
            <h2 className={styles.sectionTitle}>Bewertungen</h2>
            {d.status === "neu" && d.me.canRate && !d.myRated && (
              <Link href="/portal/entwicklung" className={`${styles.btn} ${styles.btnSmall}`}>Jetzt bewerten</Link>
            )}
            {d.status === "neu" && d.me.canRate && d.myRating && !editing && (
              <button type="button" className={`${styles.btn} ${styles.btnSmall}`} onClick={() => setEditing(true)}>
                Bewertung ändern
              </button>
            )}
          </div>
          {d.ratings.length === 0 ? (
            <p className={styles.empty}>Noch keine Bewertung in dieser Runde.</p>
          ) : (
            <div className={styles.ratings}>
              {d.ratings.map((r) => (
                <div key={r.personKey} className={styles.ratingBox}>
                  <strong>{r.label}{r.mine ? " (du)" : ""}</strong>
                  {r.scores ? (
                    <>
                      <p className={styles.text}>
                        Problem {r.scores.problem}, Markt {r.scores.markt}, Machbarkeit {r.scores.machbarkeit}
                        {r.joker ? " · Joker" : ""}
                      </p>
                      {r.comment && <p className={styles.text}>{r.comment}</p>}
                    </>
                  ) : (
                    <p className={styles.text}>Hat bewertet. Noten sichtbar, sobald alle bewertet haben.</p>
                  )}
                </div>
              ))}
            </div>
          )}
          {editing && d.status === "neu" && d.myRating && (
            <EditRating
              id={id}
              rating={d.myRating}
              jokersUsed={d.jokersUsed}
              onCancel={() => setEditing(false)}
              onSaved={async () => {
                setEditing(false);
                await load();
              }}
            />
          )}
          {d.routedReason && (
            <p className={styles.note} style={{ marginTop: 12 }}>
              Entscheid: {ROUTED_LABELS[d.routedReason]}
              {d.routedAt ? ` am ${formatDate(d.routedAt)}` : ""}
            </p>
          )}
          {d.archiveNote && <p className={styles.note} style={{ marginTop: 6 }}>{d.archiveNote}</p>}
        </section>

        {d.plan && <PlanSection plan={d.plan} />}

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Belege ({d.evidence.length})</h2>
          {d.evidence.length === 0 ? (
            <p className={styles.empty} style={{ marginTop: 12 }}>Keine Belege gespeichert.</p>
          ) : (
            <ul className={styles.links}>
              {d.evidence.map((e) => (
                <li key={e.url}>
                  <span className={styles.small}>{SOURCE_LABELS[e.source]} · </span>
                  {isHttp(e.url) ? (
                    <a href={e.url} {...EXTERNAL}>{e.title || hostOf(e.url)}</a>
                  ) : (
                    <span>{e.title || e.url}</span>
                  )}
                  {e.mentions > 1 && <span className={styles.small}> · {e.mentions}×</span>}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function List({ items }: { items: string[] }) {
  if (items.length === 0) return <p className={styles.text}>–</p>;
  return (
    <ul className={styles.text}>
      {items.map((x, i) => (
        <li key={i}>{x}</li>
      ))}
    </ul>
  );
}

function PlanSection({ plan }: { plan: PlanView }) {
  const p = plan.plan;
  return (
    <section className={styles.section}>
      <div className={styles.sectionHead}>
        <h2 className={styles.sectionTitle}>Onepager</h2>
        <span className={styles.chip} data-tone={plan.stage === "fehler" ? "warn" : plan.stage === "fertig" ? "ok" : "ai"}>
          {plan.stage === "recherche" ? "Recherche läuft" : plan.stage === "plan" ? "Onepager wird geschrieben" : plan.stage === "fertig" ? "Fertig" : "Fehler"}
        </span>
      </div>
      {plan.error && <p className={styles.error}>{plan.error}</p>}
      {!p && plan.stage !== "fehler" && <p className={styles.note}>Der Onepager entsteht. Die Seite lädt alle 10 Sekunden neu.</p>}
      {p && (
        <>
          <div className={styles.grid2}>
            <div>
              <p className={styles.label}>Problem</p>
              <p className={styles.text}>{p.problem}</p>
            </div>
            <div>
              <p className={styles.label}>Zielgruppe</p>
              <p className={styles.text}>{p.zielgruppe}</p>
            </div>
          </div>
          <p className={styles.label}>Lösungsidee</p>
          <p className={styles.text}>{p.loesung}</p>
          <p className={styles.label}>Wichtigste Features</p>
          <List items={p.features} />
          <p className={styles.label}>Konkurrenz</p>
          {p.konkurrenz.length === 0 ? (
            <p className={styles.text}>Keine Konkurrenz gefunden.</p>
          ) : (
            <ul className={styles.links}>
              {p.konkurrenz.map((c, i) => (
                <li key={`${c.name}-${i}`}>
                  {isHttp(c.url) ? <a href={c.url} {...EXTERNAL}>{c.name}</a> : <strong>{c.name}</strong>}
                  {c.unbestaetigt && <span className={styles.chip} data-tone="warn" style={{ marginLeft: 8 }}>unbestätigt</span>}
                  <span className={styles.small}> · {c.beschreibung}</span>
                </li>
              ))}
            </ul>
          )}
          <p className={styles.label}>Monetarisierung</p>
          <p className={styles.text}>{p.monetarisierung}</p>
          <div className={styles.grid2}>
            <div>
              <p className={styles.label}>Grösstes Risiko</p>
              <p className={styles.text}>{p.groesstes_risiko}</p>
            </div>
            <div>
              <p className={styles.label}>Nächster Validierungsschritt</p>
              <p className={styles.text}>{p.naechster_schritt}</p>
            </div>
          </div>
          {plan.researchUrls.length > 0 && (
            <>
              <p className={styles.label}>Recherchierte Quellen</p>
              <ul className={styles.links}>
                {plan.researchUrls.filter(isHttp).map((u) => (
                  <li key={u}>
                    <a href={u} {...EXTERNAL}>{hostOf(u)}</a>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </section>
  );
}
