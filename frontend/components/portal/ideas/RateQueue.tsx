"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { emptyDraft, isComplete, reduceKey, type RateDraft } from "@/lib/ideas/keys";
import { MAX_JOKERS_PER_MONTH } from "@/lib/ideas/ratings";
import { REGION_LABELS, SEGMENT_LABELS, type IdeaCard, type Me } from "@/lib/ideas/types";
import { ideasApi } from "./api";
import ScoreScale from "./ScoreScale";
import styles from "./ideas.module.css";

type Props = { ideas: IdeaCard[]; me: Me; jokersUsed: number; onRated: () => Promise<void> };

/** Tasten in Eingabefeldern gehören dem Feld; auf Knöpfen und Links lösen Enter und Leertaste den Knopf aus. */
function focusOwnsKey(target: EventTarget | null, key: string): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return (tag === "BUTTON" || tag === "A") && (key === "Enter" || key === " ");
}

export default function RateQueue({ ideas, me, jokersUsed, onRated }: Props) {
  const [index, setIndex] = useState(0);
  const [draft, setDraft] = useState<RateDraft>(emptyDraft);
  const [comment, setComment] = useState("");
  const [help, setHelp] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const idea = ideas.length > 0 ? ideas[Math.min(index, ideas.length - 1)] : null;
  const jokerBlocked = jokersUsed >= MAX_JOKERS_PER_MONTH && !draft.joker;

  const reset = useCallback(() => {
    setDraft(emptyDraft());
    setComment("");
    setError("");
  }, []);

  const save = useCallback(async () => {
    if (!idea || busy || !isComplete(draft)) return;
    if (draft.joker && jokersUsed >= MAX_JOKERS_PER_MONTH) return setError(`Höchstens ${MAX_JOKERS_PER_MONTH} Joker pro Monat.`);
    setBusy(true);
    const res = await ideasApi.rate(idea.id, {
      problem: draft.scores.problem as number,
      markt: draft.scores.markt as number,
      machbarkeit: draft.scores.machbarkeit as number,
      comment,
      joker: draft.joker,
    });
    setBusy(false);
    if (!res.ok) return setError(res.error);
    reset();
    await onRated();
  }, [idea, busy, draft, comment, jokersUsed, reset, onRated]);

  useEffect(() => {
    if (!me.canRate) return;
    const onKey = (e: KeyboardEvent) => {
      // Tab bleibt für die Fokus-Navigation frei; Kürzel mit Modifikatoren gehören dem Browser.
      if (e.key === "Tab" || e.ctrlKey || e.metaKey || e.altKey) return;
      if (help && (e.key === "Escape" || e.key === "?")) {
        setHelp(false);
        return;
      }
      const r = reduceKey(draft, e.key, focusOwnsKey(e.target, e.key));
      if (r.draft === draft && r.effect === "none") return;
      e.preventDefault();
      if (r.draft !== draft) setDraft(r.draft);
      if (r.effect === "save") void save();
      else if (r.effect === "next" && ideas.length > 0) {
        setIndex((i) => (i + 1) % ideas.length);
        reset();
      } else if (r.effect === "prev" && ideas.length > 0) {
        setIndex((i) => (i + ideas.length - 1) % ideas.length);
        reset();
      } else if (r.effect === "discard") reset();
      else if (r.effect === "help") setHelp(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [me.canRate, draft, help, ideas.length, save, reset]);

  if (!me.canRate) {
    return (
      <section className={styles.section}>
        <p className={styles.note}>Du kannst lesen, aber nicht bewerten.</p>
        {ideas.length === 0 ? (
          <p className={styles.empty} style={{ marginTop: 12 }}>Keine offenen Ideen.</p>
        ) : (
          <ul className={styles.links}>
            {ideas.map((i) => (
              <li key={i.id}>
                <Link href={`/portal/entwicklung/ideen/${i.id}`}>{i.title}</Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    );
  }

  if (!idea) return <p className={styles.empty}>Alles bewertet. Neue Ideen kommen mit dem nächsten Lauf.</p>;

  return (
    <section className={styles.section}>
      <div className={styles.sectionHead}>
        <span className={styles.small}>
          Idee {Math.min(index, ideas.length - 1) + 1} von {ideas.length}
        </span>
        <button type="button" className={`${styles.btn} ${styles.btnSmall}`} onClick={() => setHelp(true)} aria-label="Tastenkürzel anzeigen">
          ?
        </button>
      </div>

      <h2 className={styles.cardTitle}>{idea.title}</h2>
      <div className={styles.meta}>
        {idea.segment && <span className={styles.chip}>{SEGMENT_LABELS[idea.segment]}</span>}
        {idea.region && <span className={styles.chip}>{REGION_LABELS[idea.region]}</span>}
        {idea.round > 1 && <span className={styles.chip}>Runde {idea.round}</span>}
        {idea.mentions > 1 && <span className={styles.chip}>{idea.mentions}× erwähnt</span>}
      </div>
      <p className={styles.text}>{idea.summary}</p>
      <div className={styles.grid2}>
        <div>
          <p className={styles.label}>Zielgruppe</p>
          <p className={styles.text}>{idea.targetGroup || "–"}</p>
        </div>
        <div>
          <p className={styles.label}>Warum jetzt</p>
          <p className={styles.text}>{idea.whyNow || "–"}</p>
        </div>
      </div>
      {idea.ai && (
        <div className={styles.aiBox}>
          <b>KI-Einschätzung</b> (nur Hinweis): Problem {idea.ai.problem}, Markt {idea.ai.markt}, Machbarkeit {idea.ai.machbarkeit}
          <p className={styles.text}>{idea.ai.begruendung}</p>
        </div>
      )}
      <p className={styles.small} style={{ marginTop: 10 }}>
        <Link href={`/portal/entwicklung/ideen/${idea.id}`}>Belege ansehen ({idea.evidenceCount})</Link>
      </p>

      <ScoreScale draft={draft} onChange={setDraft} />

      <label className={styles.field} style={{ marginTop: 14 }}>
        Kommentar (optional)
        <textarea className={styles.input} maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} />
      </label>

      <div className={styles.row}>
        <label className={styles.check}>
          <input type="checkbox" checked={draft.joker} disabled={jokerBlocked} onChange={(e) => setDraft({ ...draft, joker: e.target.checked })} />
          Joker ({jokersUsed} von {MAX_JOKERS_PER_MONTH} diesen Monat)
        </label>
      </div>

      {error && <p className={styles.error} style={{ marginTop: 10 }}>{error}</p>}
      <div className={styles.row}>
        <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} disabled={busy || !isComplete(draft)} onClick={() => void save()}>
          {busy ? "Speichert …" : "Bewertung speichern"}
        </button>
        <button type="button" className={styles.btn} onClick={() => { setIndex((i) => (i + 1) % ideas.length); reset(); }} disabled={ideas.length < 2}>
          Überspringen
        </button>
      </div>

      {help && (
        <div className={styles.help} role="dialog" aria-modal="true" aria-label="Tastenkürzel" onClick={() => setHelp(false)}>
          <div className={styles.helpCard} onClick={(e) => e.stopPropagation()}>
            <h3 className={styles.sectionTitle}>Tastenkürzel</h3>
            <dl>
              <dt>1 bis 9, 0</dt>
              <dd>Note für das aktive Kriterium (0 = 10), springt weiter</dd>
              <dt>← →</dt>
              <dd>Kriterium wechseln</dd>
              <dt>J</dt>
              <dd>Joker an oder aus</dd>
              <dt>Enter</dt>
              <dd>Speichern, wenn alle drei Noten gesetzt sind</dd>
              <dt>N / P</dt>
              <dd>Nächste oder vorherige Idee</dd>
              <dt>Esc</dt>
              <dd>Entwurf verwerfen</dd>
              <dt>?</dt>
              <dd>Diese Hilfe</dd>
            </dl>
            <div className={styles.row}>
              <button type="button" className={styles.btn} onClick={() => setHelp(false)}>
                Schliessen
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
