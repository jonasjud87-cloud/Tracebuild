"use client";
import { useEffect, useRef, type CSSProperties } from "react";
import styles from "./team.module.css";

// Platzhalter-Icon, bis neue Fotos da sind
const TEAM = [
  { name: "Jonas Jud", text: "Tracebuild ist das Ergebnis vieler kleiner Schritte, gemeinsamer Entscheidungen und einer Idee, an die wir von Anfang an geglaubt haben." },
  { name: "Livio Thoma", text: "Wir haben Tracebuild von Grund auf selbst aufgebaut, mit dem Anspruch, eine Lösung zu entwickeln, die im echten Arbeitsalltag einen Unterschied macht." },
];

export default function Team() {
  const ref = useRef<HTMLElement>(null);

  // --t: 0 bis 1 vom Auftauchen bis zum Ende; die Bewegung steht im Stylesheet
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const draw = () => {
      const el = ref.current!;
      const vh = window.innerHeight;
      const top = el.getBoundingClientRect().top;
      const p = (vh * 0.5 - top) / Math.max(el.offsetHeight - vh * 0.5, 1);
      el.style.setProperty("--t", Math.min(Math.max(p, 0), 1).toFixed(4));
      // --x: 0 bis 1, waehrend der Bereich nach oben verschwindet
      const x = (vh - el.getBoundingClientRect().bottom) / (vh * 0.7);
      el.style.setProperty("--x", Math.min(Math.max(x, 0), 1).toFixed(4));
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <section ref={ref} className={styles.team} data-stop="1">
      <div className={styles.stage}>
      <h2 id="team" className={styles.label}>Team</h2>
      <p className={styles.title}>
        {["Zwei", "Gründer.", "Eine", "Vision."].map((w, i) => (
          <span key={w} style={{ "--i": i } as CSSProperties}>{w} </span>
        ))}
      </p>
      <div className={styles.list}>
        {TEAM.map((p, i) => (
          <figure key={p.name} className={styles.person} style={{ "--i": i } as CSSProperties}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" />
            </svg>
            <figcaption>
              <h3>{p.name}</h3>
              <span>Mitgründer</span>
              <p>{p.text}</p>
            </figcaption>
          </figure>
        ))}
      </div>
      </div>
    </section>
  );
}
