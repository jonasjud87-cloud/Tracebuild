"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { PORTAL_SECTIONS, type PortalIconName } from "@/lib/portal-nav";
import PortalIcon from "./PortalIcon";
import styles from "./portal.module.css";

type Entry = { label: string; hint: string; href: string; icon: PortalIconName };

const ENTRIES: Entry[] = [
  { label: "Übersicht", hint: "Startseite des Hubs", href: "/portal", icon: "home" },
  ...PORTAL_SECTIONS.map((s) => ({ label: s.label, hint: s.hint, href: `/portal/${s.slug}`, icon: s.icon })),
  { label: "Architect Dashboard", hint: "Admin-Bereich von TRACEBUILD Architect", href: "/admin", icon: "layers" },
  { label: "Zur Website", hint: "Firmenseite von TRACEBUILD", href: "/", icon: "globe" },
];

export default function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ENTRIES;
    return ENTRIES.filter((e) => e.label.toLowerCase().includes(q) || e.hint.toLowerCase().includes(q));
  }, [query]);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setIndex(0);
    const t = window.setTimeout(() => inputRef.current?.focus(), 30);
    return () => window.clearTimeout(t);
  }, [open]);

  useEffect(() => {
    setIndex(0);
  }, [query]);

  function go(entry: Entry | undefined) {
    if (!entry) return;
    onClose();
    router.push(entry.href);
  }

  function onKey(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setIndex((i) => (results.length ? (i + 1) % results.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setIndex((i) => (results.length ? (i - 1 + results.length) % results.length : 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(results[index]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className={styles.paletteBackdrop}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onMouseDown={onClose}
        >
          <motion.div
            className={styles.palette}
            role="dialog"
            aria-modal="true"
            aria-label="Suchen und navigieren"
            initial={{ opacity: 0, y: -16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 420, damping: 34 }}
            onMouseDown={(e) => e.stopPropagation()}
            onKeyDown={onKey}
          >
            <div className={styles.paletteInputRow}>
              <PortalIcon name="search" className={styles.paletteSearchIcon} />
              <input
                ref={inputRef}
                className={styles.paletteInput}
                placeholder="Suchen oder zu einem Bereich springen …"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Suchen"
              />
              <kbd className={styles.kbd}>Esc</kbd>
            </div>
            <ul className={styles.paletteList}>
              {results.length === 0 && <li className={styles.paletteEmpty}>Nichts gefunden.</li>}
              {results.map((r, i) => (
                <li key={r.href}>
                  <button
                    type="button"
                    className={styles.paletteItem}
                    data-active={i === index ? "true" : "false"}
                    onMouseEnter={() => setIndex(i)}
                    onClick={() => go(r)}
                  >
                    <PortalIcon name={r.icon} className={styles.paletteItemIcon} />
                    <span className={styles.paletteItemText}>
                      <span className={styles.paletteItemLabel}>{r.label}</span>
                      <span className={styles.paletteItemHint}>{r.hint}</span>
                    </span>
                    <PortalIcon name="arrow" className={styles.paletteItemArrow} />
                  </button>
                </li>
              ))}
            </ul>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
