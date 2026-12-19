"use client";

import type { RunView } from "@/lib/automations/types";
import styles from "./automations.module.css";

const RUN_LABELS: Record<RunView["status"], string> = { laeuft: "Läuft", fertig: "Fertig", fehler: "Fehler" };
const STEP_LABELS: Record<RunView["steps"][number]["status"], string> = { offen: "offen", fertig: "erledigt", fehler: "Fehler" };

const dateTime = (iso: string) => new Date(iso).toLocaleString("de-CH", { dateStyle: "short", timeStyle: "short" });

export function RunSteps({ run }: { run: RunView }) {
  return (
    <ol className={styles.steps}>
      {run.steps.map((s) => (
        <li key={s.key}>
          {s.label}: {STEP_LABELS[s.status]}
          {s.finishedAt && `, ${dateTime(s.finishedAt)}`}
          {s.error && <span className={styles.stepError}> ({s.error})</span>}
        </li>
      ))}
    </ol>
  );
}

type Props = { runs: RunView[] | null; error: string; resumingId: string | null; onResume: (id: string) => void; onOpenContract: (id: string) => void };

export default function RunHistory({ runs, error, resumingId, onResume, onOpenContract }: Props) {
  return (
    <section className={styles.section} aria-label="Verlauf">
      <h2 className={styles.sectionTitle}>Verlauf</h2>
      {error && <p className={styles.error} role="alert">{error}</p>}
      {!runs && !error && <p className={styles.note}>Wird geladen …</p>}
      {runs?.length === 0 && <p className={styles.empty}>Noch keine Läufe.</p>}
      {runs && runs.length > 0 && (
        <ul className={styles.list}>
          {runs.map((run) => {
            const contractId = run.steps.find((s) => s.output.contractId)?.output.contractId;
            return (
              <li key={run.id} className={styles.row}>
                <div className={styles.rowMain}>
                  <div className={styles.rowTitle}>{run.title}</div>
                  <div className={styles.rowMeta}>{run.automationName}, {run.startedByName || "Unbekannt"}, {dateTime(run.createdAt)}</div>
                  <RunSteps run={run} />
                </div>
                <div className={styles.rowActions}>
                  <span className={styles.status} data-s={run.status}>{RUN_LABELS[run.status]}</span>
                  {contractId && <button type="button" className={`${styles.btn} ${styles.btnSmall}`} onClick={() => onOpenContract(contractId)}>Entwurf ansehen</button>}
                  {run.canResume && (
                    <button type="button" className={`${styles.btn} ${styles.btnSmall}`} onClick={() => onResume(run.id)} disabled={resumingId !== null}>
                      {resumingId === run.id ? "Läuft …" : "Fortsetzen"}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
