"use client";

import { CRITERIA, type Criterion, type RateDraft } from "@/lib/ideas/keys";
import styles from "./ideas.module.css";

const CRITERION_LABELS: Record<Criterion, string> = { problem: "Problem", markt: "Markt", machbarkeit: "Machbarkeit" };
const SCALE = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/** Drei Skalen von 1 bis 10, gemeinsam für Bewerten und Ändern. */
export default function ScoreScale({ draft, onChange }: { draft: RateDraft; onChange: (d: RateDraft) => void }) {
  return (
    <>
      {CRITERIA.map((c, ci) => (
        <div key={c} className={styles.scale}>
          <span className={styles.scaleName} data-active={draft.active === ci}>
            {CRITERION_LABELS[c]}
          </span>
          <div className={styles.scaleBtns} role="radiogroup" aria-label={CRITERION_LABELS[c]}>
            {SCALE.map((v) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={draft.scores[c] === v}
                className={styles.scaleBtn}
                data-on={draft.scores[c] === v}
                onClick={() => onChange({ ...draft, scores: { ...draft.scores, [c]: v }, active: ci })}
              >
                {v}
              </button>
            ))}
          </div>
        </div>
      ))}
    </>
  );
}
