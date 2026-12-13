"use client";
import { useEffect, useRef } from "react";
import styles from "./grat.module.css";

// Drei Bergketten von hinten nach vorne
const GRATE = [
  "M0 190L90 150L150 170L260 90L330 135L400 110L520 180L610 120L700 40L760 95L820 75L930 165L1040 105L1130 130L1230 70L1330 140L1440 100V320H0Z",
  "M0 230L110 175L200 215L310 160L420 225L540 190L640 235L760 150L850 205L960 180L1070 240L1190 165L1300 215L1440 180V320H0Z",
  "M0 285L130 245L240 275L380 235L500 290L660 255L800 295L940 240L1080 285L1210 250L1330 280L1440 260V320H0Z",
];

export default function Grat() {
  const ref = useRef<HTMLDivElement>(null);

  // --f: 0 bis 1, waehrend die Berge durchs Bild ziehen
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const draw = () => {
      const el = ref.current!;
      const vh = window.innerHeight;
      const f = (vh - el.getBoundingClientRect().top) / (el.offsetHeight + vh * 0.15);
      el.style.setProperty("--f", Math.min(Math.max(f, 0), 1).toFixed(4));
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div ref={ref} className={styles.scene} aria-hidden="true">
      <div className={styles.sky} />
      <div className={styles.sun} />
      {GRATE.map((d, i) => (
        <svg key={i} className={styles.ridge} viewBox="0 0 1440 320" preserveAspectRatio="none">
          <path d={d} />
        </svg>
      ))}
    </div>
  );
}
