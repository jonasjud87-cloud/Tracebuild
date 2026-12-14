"use client";
import { useEffect, useRef } from "react";
import styles from "@/components/site/foto.module.css";

/* Fotohintergrund, der sich beim Scrollen aufloest; darunter sammeln sich schon die Partikel. */
export default function FotoHero() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = ref.current!;
    const draw = () => {
      // 0 = ganz oben, 1 = eine Bildschirmhoehe gescrollt
      const p = Math.min(Math.max(window.scrollY / window.innerHeight, 0), 1);
      el.style.setProperty("--p", String(p));
      el.style.visibility = p < 1 ? "visible" : "hidden";
    };
    draw();
    window.addEventListener("scroll", draw, { passive: true });
    window.addEventListener("resize", draw);
    return () => {
      window.removeEventListener("scroll", draw);
      window.removeEventListener("resize", draw);
    };
  }, []);

  return (
    <>
      <div ref={ref} className={styles.stage}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/landing/site/foto2.jpg" alt="Verschneite Berge über dem Tal im Abendrot" className={styles.photo} />
        <div className={styles.base} />
        <div className={styles.claim}>
          <h1>Weniger Aufwand.<br />Mehr Überblick.</h1>
          <p>KI-Lösungen für Arbeit, bei der jedes Detail zählt.</p>
        </div>
      </div>
    </>
  );
}
