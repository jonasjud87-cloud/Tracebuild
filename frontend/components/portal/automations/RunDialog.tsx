"use client";

import { useEffect, useRef, useState } from "react";
import type { AutomationCard, CustomerOption, FieldDef, PreviewView, RunView } from "@/lib/automations/types";
import { automationsApi } from "./api";
import Dialog from "./Dialog";
import { RunSteps } from "./RunHistory";
import styles from "./automations.module.css";

type Props = { automation: AutomationCard; onClose: () => void; onDone: () => void; onOpenContract: (id: string) => void };

export default function RunDialog({ automation, onClose, onDone, onOpenContract }: Props) {
  const fields = automation.fields ?? [];
  const needsCustomers = fields.some((f) => f.type === "customer");
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(fields.map((f) => [f.key, f.options?.[0]?.value ?? ""])));
  const [customers, setCustomers] = useState<CustomerOption[] | null>(null);
  /** Eingaben, Schlüssel und Vorschau gehören zusammen: Ausgeführt wird genau, was bestätigt wurde. */
  const [preview, setPreview] = useState<{ view: PreviewView; input: Record<string, string>; key: string } | null>(null);
  const [run, setRun] = useState<RunView | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  /** Gleiche Eingaben behalten ihren Schlüssel: Ein Versuch nach einem Netzwerkfehler legt nichts doppelt an. */
  const runKeys = useRef(new Map<string, string>());

  useEffect(() => {
    if (!needsCustomers) return;
    let alive = true;
    void automationsApi.customers().then((res) => {
      if (!alive) return;
      if (res.ok) setCustomers(res.data.customers);
      else setError(res.error);
    });
    return () => {
      alive = false;
    };
  }, [needsCustomers]);

  const showPreview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    const input = values;
    const res = await automationsApi.preview(automation.key, input);
    setBusy(false);
    if (!res.ok) return setError(res.error);
    const id = JSON.stringify(input);
    const key = runKeys.current.get(id) ?? crypto.randomUUID();
    runKeys.current.set(id, key);
    setPreview({ view: res.data, input, key });
  };

  const start = async () => {
    if (busy || !preview) return;
    setBusy(true);
    setError("");
    const res = await automationsApi.start(automation.key, preview.input, preview.key);
    setBusy(false);
    // Auch nach einem Fehler kann ein Lauf bestehen, deshalb immer den Verlauf neu laden.
    onDone();
    if (!res.ok) return setError(res.error);
    setRun(res.data);
  };

  const contractId = run?.steps.find((s) => s.output.contractId)?.output.contractId;

  return (
    <Dialog title={automation.name} busy={busy} onClose={onClose}>
      {error && <p className={styles.error} role="alert">{error}</p>}

      {run ? (
        <div className={styles.form}>
          <p className={styles.result} data-s={run.status} role="status">
            {run.status === "fertig" ? "Erledigt" : run.status === "fehler" ? `Fehlgeschlagen: ${run.error ?? ""}` : "Der Lauf ist noch aktiv. Den Stand zeigt der Verlauf."}
          </p>
          <RunSteps run={run} />
          {run.status === "fehler" && <p className={styles.note}>Im Verlauf kannst du den Lauf fortsetzen. Erledigte Schritte werden nicht wiederholt.</p>}
          <div className={styles.actions}>
            {contractId && <button type="button" className={styles.btn} onClick={() => onOpenContract(contractId)}>Entwurf ansehen</button>}
            <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={onClose}>Schliessen</button>
          </div>
        </div>
      ) : preview ? (
        <div className={styles.form}>
          <h3 className={styles.subTitle}>Das wird passieren</h3>
          <ul className={styles.bullets}>{preview.view.actions.map((a) => <li key={a}>{a}</li>)}</ul>
          {preview.view.warnings.map((w) => <p key={w} className={styles.warning}>{w}</p>)}
          <div className={styles.actions}>
            <button type="button" className={styles.btn} onClick={() => setPreview(null)} disabled={busy}>Zurück</button>
            <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => void start()} disabled={busy}>{busy ? "Wird ausgeführt …" : "Jetzt ausführen"}</button>
          </div>
        </div>
      ) : (
        <form className={styles.form} onSubmit={(e) => void showPreview(e)}>
          <fieldset className={styles.fieldset} disabled={busy}>
            {fields.map((f) => (
              <Field key={f.key} field={f} value={values[f.key] ?? ""} customers={customers} onChange={(v) => setValues((prev) => ({ ...prev, [f.key]: v }))} />
            ))}
          </fieldset>
          {customers?.length === 0 && <p className={styles.note}>Noch kein Kunde erfasst. Starte zuerst «Neuer Kunde».</p>}
          <div className={styles.actions}>
            <button type="button" className={styles.btn} onClick={onClose} disabled={busy}>Abbrechen</button>
            <button type="submit" className={`${styles.btn} ${styles.btnPrimary}`} disabled={busy}>{busy ? "Wird geprüft …" : "Vorschau"}</button>
          </div>
        </form>
      )}
    </Dialog>
  );
}

type FieldProps = { field: FieldDef; value: string; customers: CustomerOption[] | null; onChange: (value: string) => void };

function Field({ field, value, customers, onChange }: FieldProps) {
  const common = { className: styles.input, value, required: field.required };
  const options = field.type === "customer" ? (customers ?? []).map((c) => ({ value: c.id, label: c.name })) : field.options ?? [];
  return (
    <label className={styles.field}>
      <span>{field.label}{field.required ? " *" : ""}</span>
      {field.type === "textarea" ? (
        <textarea {...common} maxLength={field.max} onChange={(e) => onChange(e.target.value)} />
      ) : field.type === "select" || field.type === "customer" ? (
        <select {...common} onChange={(e) => onChange(e.target.value)}>
          {field.type === "customer" && <option value="">{customers ? "Bitte wählen" : "Wird geladen …"}</option>}
          {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      ) : (
        <input {...common} type={field.type} maxLength={field.max} onChange={(e) => onChange(e.target.value)} />
      )}
    </label>
  );
}
