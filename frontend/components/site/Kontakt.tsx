"use client";
import { useEffect, useRef, useState } from "react";
import styles from "./kontakt.module.css";

// Adresse fuer alle Anfragen ueber den Kontaktbereich
const MAIL = "info@tracebuild.ch";

// Anliegen: Knopftext und Betreff der E-Mail
const TOPICS = [
  { label: "Demo sehen", button: "Demo anfragen", subject: "Demo von Tracebuild" },
  { label: "Idee teilen", button: "Idee schicken", subject: "Idee für Tracebuild" },
  { label: "Frage stellen", button: "Frage schicken", subject: "Frage zu Tracebuild" },
];

export default function Kontakt() {
  const ref = useRef<HTMLElement>(null);
  const [topic, setTopic] = useState(0);
  const t = TOPICS[topic];

  // --k: Karte oeffnet sich beim Hereinkommen
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const draw = () => {
      if (!ref.current) return; // Seite schon verlassen
      const el = ref.current!;
      const vh = window.innerHeight;
      const box = el.getBoundingClientRect();
      const clamp = (v: number) => Math.min(Math.max(v, 0), 1).toFixed(4);
      el.style.setProperty("--k", clamp((vh - box.top) / (vh * 0.85)));
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <section ref={ref} className={styles.wrap} data-static="">
      <div className={styles.card}>
        <h2 id="kontakt" className={styles.label}>Kontakt</h2>
        <p className={styles.title}>Zeigen Sie uns Ihren Alltag.<br />Wir zeigen Ihnen Tracebuild.</p>
        <div className={styles.topics} role="group" aria-label="Anliegen wählen">
          {TOPICS.map((x, i) => (
            <button key={x.label} type="button" aria-pressed={i === topic} onClick={() => setTopic(i)}>{x.label}</button>
          ))}
        </div>
        <a className={styles.send} href={`mailto:${MAIL}?subject=${encodeURIComponent(t.subject)}`}>{t.button} →</a>
      </div>
    </section>
  );
}
