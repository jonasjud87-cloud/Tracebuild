"use client";

import { useEffect, useState } from "react";
import type { ContractView } from "@/lib/automations/types";
import { automationsApi } from "./api";
import Dialog from "./Dialog";
import styles from "./automations.module.css";

export default function ContractDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const [contract, setContract] = useState<ContractView | null>(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    let alive = true;
    void automationsApi.contract(id).then((res) => {
      if (!alive) return;
      if (res.ok) setContract(res.data);
      else setError(res.error);
    });
    return () => {
      alive = false;
    };
  }, [id]);

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setNote("Kopiert.");
    } catch {
      setNote("Kopieren nicht möglich. Bitte den Text von Hand markieren.");
    }
  };

  const download = (c: ContractView) => {
    const url = URL.createObjectURL(new Blob([c.body], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `Entwurf ${c.title.replace(/[\\/:*?"<>|]/g, "-")}.txt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <Dialog title={contract?.title ?? "Vertragsentwurf"} onClose={onClose}>
      {error && <p className={styles.error} role="alert">{error}</p>}
      {!contract && !error && <p className={styles.note}>Wird geladen …</p>}
      {contract && (
        <>
          <pre className={styles.draft} tabIndex={0}>{contract.body}</pre>
          <div className={styles.actions}>
            <span className={styles.note} role="status">{note}</span>
            <button type="button" className={styles.btn} onClick={() => void copy(contract.body)}>Kopieren</button>
            <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => download(contract)}>Als Textdatei laden</button>
          </div>
        </>
      )}
    </Dialog>
  );
}
