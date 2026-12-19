"use client";

import { useEffect, useRef } from "react";
import PortalIcon from "@/components/portal/PortalIcon";
import styles from "./automations.module.css";

const FOCUSABLE = "button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex='0']";

type Props = { title: string; busy?: boolean; onClose: () => void; children: React.ReactNode };

/** Modaler Dialog: Escape schliesst, der Fokus bleibt darin und kehrt danach zurück. */
export default function Dialog({ title, busy = false, onClose, children }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const before = document.activeElement;
    ref.current?.focus();
    return () => {
      if (before instanceof HTMLElement) before.focus();
    };
  }, []);

  // Nach einem Ansichtswechsel ist der geklickte Knopf weg und der Fokus auf body: Escape und Tab griffen dann nicht.
  useEffect(() => {
    if (ref.current && !ref.current.contains(document.activeElement)) ref.current.focus();
  });

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      if (!busy) onClose();
      return;
    }
    if (e.key !== "Tab" || !ref.current) return;
    const items = Array.from(ref.current.querySelectorAll<HTMLElement>(FOCUSABLE));
    const first = items[0];
    const last = items[items.length - 1];
    if (!first || !last) return e.preventDefault();
    const active = document.activeElement;
    if (e.shiftKey && (active === first || active === ref.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <div className={styles.overlay}>
      <div ref={ref} className={styles.dialog} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} onKeyDown={onKeyDown}>
        <div className={styles.dialogHead}>
          <h2 className={styles.dialogTitle}>{title}</h2>
          <button type="button" className={styles.closeBtn} onClick={onClose} disabled={busy} aria-label="Schliessen">
            <PortalIcon name="close" className={styles.closeIcon} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
