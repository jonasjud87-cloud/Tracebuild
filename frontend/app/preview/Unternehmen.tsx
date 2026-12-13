"use client";
import { useEffect, useRef } from "react";
import styles from "./unternehmen.module.css";

// Zeilen bewusst nach Sinneinheiten umbrochen
const LINES = ["Wir entwickeln Lösungen für Fachbereiche,", "in denen Effizienz, Präzision und Klarheit zählen."];
const ACCENT = ["Effizienz,", "Präzision", "Klarheit"];

const clamp = (v: number) => Math.min(Math.max(v, 0), 1);

/* Abschnitt "Unternehmen": bleibt stehen, waehrend die Woerter nacheinander hell werden. */
export default function Unternehmen() {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const section = ref.current!;
    const inner = section.querySelector<HTMLElement>("[data-inner]")!;
    const words = section.querySelectorAll<HTMLElement>("[data-word]");
    let p = 0, frame = 0;
    const draw = () => {
      const box = section.getBoundingClientRect();
      const target = clamp(-box.top / Math.max(box.height - window.innerHeight, 1));
      p += (target - p) * 0.12; // weich nachziehen wie im Hero
      const enter = clamp(p / 0.12);
      const leave = clamp((p - 0.82) / 0.15); // am Ende wieder ins Schwarze
      inner.style.opacity = String(enter * (1 - leave));
      inner.style.transform = `translateY(${32 * (1 - enter) - 48 * leave}px)`;
      const reveal = clamp((p - 0.12) / 0.63);
      words.forEach((el, i) => {
        const start = (i / words.length) * 0.85;
        el.style.opacity = String(0.14 + 0.86 * clamp((reveal - start) / 0.15));
      });
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);

  let index = 0;
  return (
    <section ref={ref} className={styles.section} aria-labelledby="unternehmen">
      <div className={styles.sticky}>
        <div data-inner className={styles.inner}>
          <h2 id="unternehmen" className={styles.label}>Unternehmen</h2>
          <p className={styles.title}>Wir sind Tracebuild.</p>
          <p className={styles.text}>
            {LINES.map((line) => (
              <span key={line} className={styles.line}>
                {line.split(" ").map((w) => {
                  const i = index++;
                  return (
                    <span key={i}>
                      <span data-word className={ACCENT.includes(w) ? styles.accent : undefined}>{w}</span>{" "}
                    </span>
                  );
                })}
              </span>
            ))}
          </p>
        </div>
      </div>
    </section>
  );
}
