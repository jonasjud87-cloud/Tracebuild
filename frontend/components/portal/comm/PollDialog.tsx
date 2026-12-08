"use client";

import { useState } from "react";
import type { CommPollInput } from "@/lib/comm/types";
import CommIcon from "./CommIcons";
import c from "./comm.module.css";

type Props = { onClose: () => void; onCreate: (poll: CommPollInput) => void };

export default function PollDialog({ onClose, onCreate }: Props) {
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [multiple, setMultiple] = useState(false);
  const [anonymous, setAnonymous] = useState(false);
  const [closes, setCloses] = useState("");
  const [error, setError] = useState("");

  const setOpt = (i: number, v: string) => setOptions((o) => o.map((x, j) => (j === i ? v : x)));

  const submit = () => {
    const opts = Array.from(new Set(options.map((o) => o.trim()).filter(Boolean)));
    if (!question.trim()) return setError("Bitte eine Frage eingeben.");
    if (opts.length < 2) return setError("Mindestens zwei verschiedene Optionen nötig.");
    let closesAt: string | null = null;
    if (closes) {
      const t = Date.parse(closes);
      if (Number.isNaN(t) || t <= Date.now()) return setError("Das Enddatum muss in der Zukunft liegen.");
      closesAt = new Date(t).toISOString();
    }
    onCreate({ question: question.trim(), options: opts, multiple, anonymous, closesAt });
  };

  return (
    <div className={c.overlay} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={c.dialog} role="dialog" aria-modal="true" aria-label="Abstimmung erstellen">
        <div className={c.dialogHead}>
          <h2>Abstimmung erstellen</h2>
          <button type="button" className={c.iconBtn} onClick={onClose} aria-label="Schliessen">
            <CommIcon name="x" />
          </button>
        </div>
        <label className={c.field}>
          <span>Frage</span>
          <input value={question} maxLength={200} onChange={(e) => setQuestion(e.target.value)} placeholder="Wann treffen wir uns?" autoFocus />
        </label>
        <div className={c.field}>
          <span>Optionen</span>
          {options.map((o, i) => (
            <div key={i} className={c.optRow}>
              <input value={o} maxLength={100} onChange={(e) => setOpt(i, e.target.value)} placeholder={`Option ${i + 1}`} />
              {options.length > 2 && (
                <button type="button" className={c.iconBtn} onClick={() => setOptions((x) => x.filter((_, j) => j !== i))} aria-label="Option entfernen">
                  <CommIcon name="x" />
                </button>
              )}
            </div>
          ))}
          {options.length < 10 && (
            <button type="button" className={c.linkBtn} onClick={() => setOptions((x) => [...x, ""])}>
              + Option hinzufügen
            </button>
          )}
        </div>
        <div className={c.toggles}>
          <label>
            <input type="checkbox" checked={multiple} onChange={(e) => setMultiple(e.target.checked)} /> Mehrfachauswahl erlauben
          </label>
          <label>
            <input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} /> Anonym abstimmen
          </label>
        </div>
        <label className={c.field}>
          <span>Endet am (optional)</span>
          <input type="datetime-local" value={closes} onChange={(e) => setCloses(e.target.value)} />
        </label>
        {error && <p className={c.error}>{error}</p>}
        <div className={c.dialogFoot}>
          <button type="button" className={c.ghostBtn} onClick={onClose}>
            Abbrechen
          </button>
          <button type="button" className={c.primaryBtn} onClick={submit}>
            Abstimmung senden
          </button>
        </div>
      </div>
    </div>
  );
}
