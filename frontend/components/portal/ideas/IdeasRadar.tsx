"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { budgetHint } from "@/lib/ideas/budget";
import type { RadarSummary } from "@/lib/ideas/types";
import { ideasApi } from "./api";
import IdeaSettingsPanel from "./IdeaSettings";
import Pipeline from "./Pipeline";
import RateQueue from "./RateQueue";
import styles from "./ideas.module.css";

type Tab = "bewerten" | "pipeline" | "einstellungen";

export default function IdeasRadar() {
  const [data, setData] = useState<RadarSummary | null>(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>("bewerten");

  const load = useCallback(async () => {
    const res = await ideasApi.list();
    if (res.ok) {
      setData(res.data);
      setError("");
    } else setError(res.error);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toRate = useMemo(() => (data ? data.ideas.filter((i) => i.status === "neu" && !i.myRated) : []), [data]);
  const hint = data ? budgetHint(data.budget.limit, data.budget.spent) : null;

  return (
    <div className={styles.wrap}>
      <div className={styles.head}>
        <div>
          <p className={styles.eyebrow}>Unternehmensentwicklung</p>
          <h1 className={styles.title}>Ideen-Radar</h1>
          <p className={styles.lead}>Wöchentlich gesammelte Signale, verdichtet zu Ideen. Bewerten, ausarbeiten, als Produkt übernehmen.</p>
        </div>
        {hint && (
          <span className={styles.budget} data-tone={hint.tone}>
            {hint.text}
          </span>
        )}
      </div>

      <div className={styles.tabs} role="tablist">
        <button type="button" role="tab" className={styles.tab} data-active={tab === "bewerten"} aria-selected={tab === "bewerten"} onClick={() => setTab("bewerten")}>
          Zu bewerten ({toRate.length})
        </button>
        <button type="button" role="tab" className={styles.tab} data-active={tab === "pipeline"} aria-selected={tab === "pipeline"} onClick={() => setTab("pipeline")}>
          Pipeline
        </button>
        <button type="button" role="tab" className={styles.tab} data-active={tab === "einstellungen"} aria-selected={tab === "einstellungen"} onClick={() => setTab("einstellungen")}>
          Einstellungen
        </button>
      </div>

      <div className={styles.stack}>
        {error && <p className={styles.error}>{error}</p>}
        {!data && !error && <div className={styles.skeleton} />}
        {data && tab === "bewerten" && <RateQueue ideas={toRate} me={data.me} jokersUsed={data.jokersUsed} onRated={load} />}
        {data && tab === "pipeline" && <Pipeline ideas={data.ideas} />}
        {data && tab === "einstellungen" && <IdeaSettingsPanel onSaved={load} />}
      </div>
    </div>
  );
}
