"use client";

import { useCallback, useEffect, useState } from "react";
import { MAX_BUDGET_USD } from "@/lib/ideas/settings";
import { IDEA_SOURCES, SOURCE_LABELS, type IdeaSource, type RunView, type SettingsView } from "@/lib/ideas/types";
import { formatDate } from "@/components/portal/products/format";
import { ideasApi } from "./api";
import styles from "./ideas.module.css";

type Form = {
  profileText: string;
  keywords: string;
  subreddits: string;
  seSites: string;
  sources: Record<IdeaSource, boolean>;
  highThreshold: string;
  lowThreshold: string;
  autoElaborate: boolean;
  monthlyBudgetUsd: string;
  ideasPerRun: string;
};

const KIND_LABELS: Record<string, string> = {
  websuche: "Websuche (Sammeln)",
  vorfilter: "Vorfilter",
  verdichten: "Verdichten",
  recherche: "Onepager: Recherche",
  plan: "Onepager: Text",
};

const RUN_STAGE_LABELS: Record<RunView["stage"], string> = { sammeln: "Sammeln", vorfiltern: "Vorfiltern", verdichten: "Verdichten", fertig: "Fertig" };
const RUN_STATUS_LABELS: Record<RunView["status"], string> = { laeuft: "läuft", fertig: "fertig", fehler: "Fehler" };
/** Hinweis eines beendeten Laufs. Unbekanntes (z. B. Quellenfehler) erscheint unverändert. */
const RUN_NOTE_LABELS: Record<string, string> = {
  keine_ideen: "keine Ideen gefunden, Lauf kann wiederholt werden",
  keine_signale: "keine Signale",
  ohne_ki_kein_budget: "ohne KI, kein Budget gesetzt",
  budget_kein_budget: "kein Budget gesetzt",
  budget_monatsbudget: "Monatsbudget erschöpft",
};

function toForm(v: SettingsView): Form {
  const s = v.settings;
  return {
    profileText: s.profileText,
    keywords: s.keywords.join(", "),
    subreddits: s.subreddits.join(", "),
    seSites: s.seSites.join(", "),
    sources: { ...s.sources },
    highThreshold: String(s.highThreshold),
    lowThreshold: String(s.lowThreshold),
    autoElaborate: s.autoElaborate,
    monthlyBudgetUsd: s.monthlyBudgetUsd === null ? "" : String(s.monthlyBudgetUsd),
    ideasPerRun: String(s.ideasPerRun),
  };
}

const splitList = (v: string) => v.split(/[,\n]/).map((x) => x.trim()).filter(Boolean);
const num = (v: string) => (v.trim() === "" ? NaN : Number(v.replace(",", ".")));

export default function IdeaSettingsPanel({ onSaved }: { onSaved: () => Promise<void> }) {
  const [view, setView] = useState<SettingsView | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await ideasApi.settings();
    if (res.ok) {
      setView(res.data);
      setForm(toForm(res.data));
      setError("");
    } else setError(res.error);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (!view || !form) return error ? <p className={styles.error}>{error}</p> : <div className={styles.skeleton} />;
  const ro = !view.canEdit;
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm({ ...form, [k]: v });

  const save = async () => {
    if (busy || ro) return;
    const budget = form.monthlyBudgetUsd.trim() === "" ? null : num(form.monthlyBudgetUsd);
    // Ungültige Zahl nicht als «kein Budget» senden: das würde alle KI-Schritte stillschweigend pausieren.
    if (budget !== null && !Number.isFinite(budget)) return setError("Monatsbudget: Zahl eingeben oder Feld leeren.");
    setBusy(true);
    setNote("");
    const res = await ideasApi.saveSettings({
      profileText: form.profileText,
      keywords: splitList(form.keywords),
      subreddits: splitList(form.subreddits),
      seSites: splitList(form.seSites),
      sources: form.sources,
      highThreshold: num(form.highThreshold),
      lowThreshold: num(form.lowThreshold),
      autoElaborate: form.autoElaborate,
      monthlyBudgetUsd: budget,
      ideasPerRun: num(form.ideasPerRun),
    });
    setBusy(false);
    if (!res.ok) return setError(res.error);
    setView(res.data);
    setForm(toForm(res.data));
    setError("");
    setNote("Gespeichert.");
    await onSaved();
  };

  const startRun = async () => {
    if (busy || ro) return;
    setBusy(true);
    setNote("");
    const res = await ideasApi.startRun();
    setBusy(false);
    if (!res.ok) return setError(res.error);
    setError("");
    setNote("Lauf gestartet. Ergebnisse erscheinen in einigen Minuten.");
    await load();
  };

  const kinds = Object.entries(view.costByKind).filter(([, v]) => v > 0);
  const run = view.lastRun;

  return (
    <>
      {error && <p className={styles.error} role="alert">{error}</p>}
      {note && <p className={styles.note} role="status">{note}</p>}
      <section className={styles.section}>
        <div className={styles.sectionHead}>
          <h2 className={styles.sectionTitle}>Läufe und Kosten</h2>
          {!ro && (
            <button type="button" className={`${styles.btn} ${styles.btnSmall}`} disabled={busy} onClick={() => void startRun()}>
              Lauf jetzt starten
            </button>
          )}
        </div>
        <p className={styles.note}>
          Diesen Monat: {view.monthCost.toFixed(2)} USD
          {view.settings.monthlyBudgetUsd === null ? " · kein Budget gesetzt, KI-Schritte pausiert" : ` von ${view.settings.monthlyBudgetUsd.toFixed(2)} USD`}
        </p>
        {kinds.length > 0 && (
          <ul className={styles.links}>
            {kinds.map(([k, v]) => (
              <li key={k} className={styles.small}>
                {KIND_LABELS[k] ?? k}: {v.toFixed(2)} USD
              </li>
            ))}
          </ul>
        )}
        <p className={styles.label}>Letzter Lauf</p>
        {run ? (
          <p className={styles.text}>
            {formatDate(run.createdAt)} · {run.kind === "cron" ? "wöchentlich" : "manuell"} · {RUN_STAGE_LABELS[run.stage]} · {RUN_STATUS_LABELS[run.status]}
            {run.note ? ` · ${RUN_NOTE_LABELS[run.note] ?? run.note}` : ""}
            {run.error ? ` · ${run.error}` : ""}
          </p>
        ) : (
          <p className={styles.text}>Noch kein Lauf.</p>
        )}
      </section>

      <section className={styles.section}>
        <div className={styles.sectionHead}>
          <h2 className={styles.sectionTitle}>Suchprofil und Quellen</h2>
          {ro && <span className={styles.small}>Nur Admins können ändern.</span>}
        </div>
        {!view.redditConfigured && (
          <p className={styles.note} style={{ marginBottom: 12 }}>
            Reddit ist nicht eingerichtet (App-Zugang fehlt). Die Quelle wird übersprungen.
          </p>
        )}
        <fieldset disabled={ro || busy} style={{ border: 0, padding: 0, margin: 0 }}>
          <label className={styles.field}>
            Suchprofil
            <textarea className={styles.input} maxLength={4000} value={form.profileText} onChange={(e) => set("profileText", e.target.value)} />
          </label>
          <div className={styles.grid2} style={{ marginTop: 12 }}>
            <label className={styles.field}>
              Keywords (Komma-getrennt, max. 15)
              <input className={styles.input} value={form.keywords} onChange={(e) => set("keywords", e.target.value)} />
            </label>
            <label className={styles.field}>
              Subreddits (max. 6)
              <input className={styles.input} value={form.subreddits} onChange={(e) => set("subreddits", e.target.value)} />
            </label>
            <label className={styles.field}>
              Stack-Exchange-Sites (max. 6)
              <input className={styles.input} value={form.seSites} onChange={(e) => set("seSites", e.target.value)} />
            </label>
            <label className={styles.field}>
              Ideen je Lauf (1 bis 20)
              <input className={styles.input} type="number" min={1} max={20} value={form.ideasPerRun} onChange={(e) => set("ideasPerRun", e.target.value)} />
            </label>
          </div>
          <p className={styles.label}>Quellen</p>
          <div className={styles.row} style={{ marginTop: 4 }}>
            {IDEA_SOURCES.map((s) => (
              <label key={s} className={styles.check}>
                <input type="checkbox" checked={form.sources[s]} onChange={(e) => set("sources", { ...form.sources, [s]: e.target.checked })} />
                {SOURCE_LABELS[s]}
              </label>
            ))}
          </div>
          <p className={styles.label}>Bewertung und Budget</p>
          <div className={styles.grid2}>
            <label className={styles.field}>
              Schwelle hoch (Mittel über beide)
              <input className={styles.input} type="number" min={1} max={10} step={0.5} value={form.highThreshold} onChange={(e) => set("highThreshold", e.target.value)} />
            </label>
            <label className={styles.field}>
              Schwelle tief (beide darunter oder gleich)
              <input className={styles.input} type="number" min={1} max={10} step={0.5} value={form.lowThreshold} onChange={(e) => set("lowThreshold", e.target.value)} />
            </label>
            <label className={styles.field}>
              Monatsbudget USD (leer = keine KI-Schritte, max. {MAX_BUDGET_USD})
              <input className={styles.input} type="number" min={0} max={MAX_BUDGET_USD} step={1} value={form.monthlyBudgetUsd} onChange={(e) => set("monthlyBudgetUsd", e.target.value)} />
            </label>
          </div>
          <div className={styles.row}>
            <label className={styles.check}>
              <input type="checkbox" checked={form.autoElaborate} onChange={(e) => set("autoElaborate", e.target.checked)} />
              Für hoch bewertete Ideen automatisch einen Onepager erstellen
            </label>
          </div>
        </fieldset>
        {!ro && (
          <div className={styles.row}>
            <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} disabled={busy} onClick={() => void save()}>
              {busy ? "Speichert …" : "Einstellungen speichern"}
            </button>
          </div>
        )}
      </section>
    </>
  );
}
