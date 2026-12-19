"use client";

import { useCallback, useEffect, useState } from "react";
import type { AutomationCard, AutomationsOverview, AutomationStatus, RunView } from "@/lib/automations/types";
import { automationsApi } from "./api";
import ContractDialog from "./ContractDialog";
import RunDialog from "./RunDialog";
import RunHistory from "./RunHistory";
import styles from "./automations.module.css";

const STATUS_LABELS: Record<AutomationStatus, string> = { bereit: "Bereit", nicht_eingerichtet: "Nicht eingerichtet", geplant: "Geplant" };

export default function AutomationsView() {
  const [data, setData] = useState<AutomationsOverview | null>(null);
  const [error, setError] = useState("");
  const [runs, setRuns] = useState<RunView[] | null>(null);
  const [runsError, setRunsError] = useState("");
  const [active, setActive] = useState<AutomationCard | null>(null);
  const [contractId, setContractId] = useState<string | null>(null);
  const [resumingId, setResumingId] = useState<string | null>(null);

  const loadRuns = useCallback(async () => {
    const res = await automationsApi.runs();
    if (res.ok) setRuns(res.data.runs);
    setRunsError(res.ok ? "" : res.error);
  }, []);

  useEffect(() => {
    void automationsApi.list().then((res) => {
      if (!res.ok) return setError(res.error);
      setData(res.data);
      if (res.data.isAdmin) void loadRuns();
    });
  }, [loadRuns]);

  const resume = async (id: string) => {
    if (resumingId) return;
    setResumingId(id);
    const res = await automationsApi.resume(id);
    await loadRuns();
    setResumingId(null);
    if (!res.ok) setRunsError(res.error);
  };

  const openContract = (id: string) => {
    setActive(null);
    setContractId(id);
  };

  return (
    <div className={styles.wrap}>
      <h1 className={styles.title}>Automationen</h1>
      <p className={styles.lead}>Wiederkehrende Abläufe per Knopfdruck. Vor jeder Ausführung siehst du, was passieren wird.</p>
      {error && <p className={styles.pageError} role="alert">{error}</p>}
      {!data && !error && <div className={styles.skeleton} />}
      {data && (
        <>
          {!data.isAdmin && <p className={styles.lead}>Starten können Automationen nur Admins.</p>}
          <div className={styles.grid}>
            {data.automations.map((a) => (
              <article key={a.key} className={styles.card}>
                <div className={styles.cardHead}>
                  <h2 className={styles.cardTitle}>{a.name}</h2>
                  <span className={styles.status} data-s={a.status}>{STATUS_LABELS[a.status]}</span>
                </div>
                <p className={styles.cardText}>{a.description}</p>
                {a.status === "nicht_eingerichtet" && data.isAdmin && (
                  <p className={styles.note}>{a.missingEnv?.length ? `Es fehlt: ${a.missingEnv.join(", ")}` : "Der Ablauf ist noch nicht umgesetzt."}</p>
                )}
                {a.canRun && <button type="button" className={`${styles.btn} ${styles.btnPrimary} ${styles.cardBtn}`} onClick={() => setActive(a)} aria-label={`${a.name} starten`}>Starten</button>}
              </article>
            ))}
          </div>
          {data.isAdmin && <RunHistory runs={runs} error={runsError} resumingId={resumingId} onResume={(id) => void resume(id)} onOpenContract={openContract} />}
        </>
      )}
      {active && <RunDialog automation={active} onClose={() => setActive(null)} onDone={() => void loadRuns()} onOpenContract={openContract} />}
      {contractId && <ContractDialog id={contractId} onClose={() => setContractId(null)} />}
    </div>
  );
}
