"use client";

import Link from "next/link";
import { PIPELINE_COLUMNS, type IdeaCard } from "@/lib/ideas/types";
import styles from "./ideas.module.css";

const EMPTY_HINTS: Record<string, string> = {
  neu: "Neue Ideen kommen mit dem nächsten Lauf.",
  backlog: "Bewertete Ideen im Mittelfeld.",
  ausarbeitung: "Hoch bewertete Ideen.",
  plan_fertig: "Bereit zum Entscheid.",
  uebernommen: "Als Produkt übernommen.",
  archiviert: "Tief bewertete oder verworfene Ideen.",
};

export default function Pipeline({ ideas }: { ideas: IdeaCard[] }) {
  return (
    <div className={styles.boardWrap}>
      <div className={styles.board}>
        {PIPELINE_COLUMNS.map((col) => {
          const items = ideas.filter((i) => col.statuses.includes(i.status));
          return (
            <section key={col.key} className={styles.col} data-stage={col.key} aria-label={col.label}>
              <div className={styles.colHead}>
                <span className={styles.colDot} aria-hidden="true" />
                <span className={styles.colName}>{col.label}</span>
                <span className={styles.colCount}>{items.length}</span>
              </div>
              {items.length === 0 && <p className={styles.colEmpty}>{EMPTY_HINTS[col.key]}</p>}
              {items.map((i) => (
                <Link key={i.id} href={`/portal/entwicklung/ideen/${i.id}`} className={styles.mini}>
                  <div className={styles.miniTitle}>{i.title}</div>
                  <div className={styles.meta}>
                    {i.status === "bereit_zur_ausarbeitung" && <span className={styles.chip}>wartet</span>}
                    {i.status === "ausarbeitung" && <span className={styles.chip} data-tone="ai">läuft</span>}
                    {i.status === "neu" && i.myRated && <span className={styles.chip} data-tone="ok">bewertet</span>}
                    {i.mentions > 1 && <span className={styles.chip}>{i.mentions}× erwähnt</span>}
                  </div>
                </Link>
              ))}
            </section>
          );
        })}
      </div>
    </div>
  );
}
