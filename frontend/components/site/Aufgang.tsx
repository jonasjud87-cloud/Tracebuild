"use client";
import { useEffect, useRef, type ReactNode } from "react";
import styles from "@/components/site/foto.module.css";

// Vorhang: die Seite hebt sich wie ein Blatt, darunter liegt der Footer. --f: 0 bis 1
export default function Aufgang({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const draw = () => {
      if (!ref.current) return; // Seite schon verlassen
      const el = ref.current!;
      const vh = window.innerHeight;
      const sheet = el.previousElementSibling!.getBoundingClientRect().bottom;
      const f = (vh - sheet) / (Math.min(el.offsetHeight, vh) * 0.95);
      el.style.setProperty("--f", Math.min(Math.max(f, 0), 1).toFixed(4));
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);

  return <div ref={ref} className={styles.reveal}>{children}</div>;
}
