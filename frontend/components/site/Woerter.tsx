"use client";
import { useEffect, useRef } from "react";
import base from "@/components/site/page.module.css";
import styles from "@/components/site/foto.module.css";

const WORDS = ["Vision.", "Technologie.", "Fortschritt."];
const TOTAL = WORDS.join("").length;
const SPAN = 0.3;
const clamp = (v: number) => Math.min(Math.max(v, 0), 1);

/* Die drei Woerter erscheinen Buchstabe fuer Buchstabe, sobald das Foto weg ist. */
export default function Woerter() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const track = ref.current!;
    const chars = track.querySelectorAll<HTMLElement>("[data-char]");
    const title = track.querySelector("h2")!;
    let p = 0, frame = 0;
    const draw = () => {
      const box = track.getBoundingClientRect();
      const off = window.innerHeight * 0.6; // solange liegt noch das Foto darueber
      const target = clamp((-box.top - off) / Math.max(box.height - window.innerHeight - off, 1));
      p += (target - p) * 0.1;
      const words = clamp(p / 0.6);
      title.style.opacity = String(1 - clamp((p - 0.82) / 0.15));
      chars.forEach((el, i) => {
        const v = clamp((words - (i / TOTAL) * (1 - SPAN)) / SPAN);
        el.style.opacity = String(v);
        el.style.transform = `translateY(${0.45 * (1 - v)}em)`;
        el.style.filter = `blur(${10 * (1 - v)}px)`;
      });
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div ref={ref} className={styles.wordsTrack}>
      <div className={base.stage}>
        <div className={base.black} style={{ opacity: 1, visibility: "visible" }}>
          <h2 className={base.words} aria-label={WORDS.join(" ")}>
            {WORDS.map((word, wi) => (
              <span key={word} className={`${base.word}${wi === 1 ? ` ${base.sand}` : ""}`} aria-hidden="true">
                {Array.from(word).map((ch, i) => (
                  <span key={i} data-char className={base.char}>{ch}</span>
                ))}
              </span>
            ))}
          </h2>
        </div>
      </div>
    </div>
  );
}
