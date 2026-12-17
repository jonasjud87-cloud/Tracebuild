"use client";

import { useState } from "react";
import type { RateDraft } from "@/lib/ideas/keys";
import { MAX_JOKERS_PER_MONTH } from "@/lib/ideas/ratings";
import type { IdeaDetailView } from "@/lib/ideas/types";
import { ideasApi } from "./api";
import ScoreScale from "./ScoreScale";
import styles from "./ideas.module.css";

type Props = { id: string; rating: NonNullable<IdeaDetailView["myRating"]>; jokersUsed: number; onSaved: () => Promise<void>; onCancel: () => void };

/** Eigene Bewertung ändern. Der Server erlaubt es nur, solange die Idee «neu» ist. */
export default function EditRating({ id, rating, jokersUsed, onSaved, onCancel }: Props) {
  const [draft, setDraft] = useState<RateDraft>({
    scores: { problem: rating.problem, markt: rating.markt, machbarkeit: rating.machbarkeit },
    active: 0,
    joker: rating.joker,
  });
  const [comment, setComment] = useState(rating.comment);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { problem, markt, machbarkeit } = draft.scores;

  const save = async () => {
    if (busy || problem === null || markt === null || machbarkeit === null) return;
    setBusy(true);
    const res = await ideasApi.rate(id, { problem, markt, machbarkeit, comment, joker: draft.joker });
    setBusy(false);
    if (!res.ok) return setError(res.error);
    await onSaved();
  };

  return (
    <div style={{ marginTop: 14 }}>
      <ScoreScale draft={draft} onChange={setDraft} />
      <label className={styles.field} style={{ marginTop: 14 }}>
        Kommentar (optional)
        <textarea className={styles.input} maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} />
      </label>
      <div className={styles.row}>
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={draft.joker}
            disabled={!draft.joker && !rating.joker && jokersUsed >= MAX_JOKERS_PER_MONTH}
            onChange={(e) => setDraft({ ...draft, joker: e.target.checked })}
          />
          Joker ({jokersUsed} von {MAX_JOKERS_PER_MONTH} diesen Monat)
        </label>
      </div>
      {error && <p className={styles.error} style={{ marginTop: 10 }}>{error}</p>}
      <div className={styles.row}>
        <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} disabled={busy} onClick={() => void save()}>
          {busy ? "Speichert …" : "Änderung speichern"}
        </button>
        <button type="button" className={styles.btn} disabled={busy} onClick={onCancel}>
          Abbrechen
        </button>
      </div>
    </div>
  );
}
