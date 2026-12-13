"use client";
import { useEffect, useRef, type CSSProperties } from "react";
import styles from "./produkte.module.css";
import Dashboard from "@/components/site/Dashboard";

// Neues Produkt = neuer Eintrag; es bekommt automatisch eine eigene grosse Karte
const PRODUCTS = [
  {
    name: "Architect",
    tag: "Tracebuild",
    text: "Baupläne gegen Normen und Vorgaben prüfen. Die Fachperson entscheidet.",
    chips: ["Plan als PDF hochladen", "Hinweise mit Normbezug", "Selbst beurteilen"],
    href: "/architekt",
    visual: <Dashboard />,
  },
];

// Beispiel-Hinweise: Titel, Detail
const HINTS = [
  ["Tür zu schmal?", "Im Plan sind es 75 cm, eure Bürovorgabe verlangt 80 cm."],
  ["Genug Tageslicht?", "Die Fenster in Zimmer 2 liegen unter dem Richtwert im Baureglement."],
];

export default function Produkte() {
  const scenes = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);

  // Scrollfortschritt als CSS-Variablen; die Bewegung selbst steht im Stylesheet
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const pinned = window.matchMedia("(min-width: 801px) and (min-height: 640px)");
    const clamp = (v: number) => Math.min(Math.max(v, 0), 1);
    let frame = 0;
    const draw = () => {
      const vh = window.innerHeight;
      scenes.current!.querySelectorAll<HTMLElement>("section").forEach((el) => {
        const box = el.getBoundingClientRect();
        const p = pinned.matches ? clamp(-box.top / Math.max(box.height - vh, 1)) : clamp((vh - box.top) / (vh * 0.9));
        el.style.setProperty("--p", p.toFixed(4));
      });
      row.current!.style.setProperty("--q", clamp((vh - row.current!.getBoundingClientRect().top) / (vh * 0.75)).toFixed(4));
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div className={styles.wrap}>
      <div ref={scenes}>
        {PRODUCTS.map((p, n) => (
          <section key={p.name} className={styles.scene} data-stop="0.85" aria-label={p.name}>
            <div className={styles.pin_stage}>
              {n === 0 && <h2 id="produkte" className={styles.label}>Produkte</h2>}
              <article className={`${styles.card} ${styles.hero}`}>
                <div className={styles.copy}>
                  <h3 className={styles.name}>{p.name}<sup>{p.tag}</sup></h3>
                  <p className={styles.text}>{p.text}</p>
                  <ul className={styles.chips}>
                    {p.chips.map((c, i) => <li key={c} style={{ "--i": i } as CSSProperties}>{c}</li>)}
                  </ul>
                  <a href={p.href} className={styles.button}>Mehr erfahren →</a>
                </div>
                {p.visual}
              </article>
            </div>
          </section>
        ))}
      </div>

      <div ref={row} className={styles.row}>
        <article className={`${styles.card} ${styles.sand}`}>
          <h3 className={styles.name}>Du entscheidest.</h3>
          <p className={styles.text}>Tracebuild gibt Hinweise. Am Plan wird nichts geändert, das bleibt bei dir.</p>
          <div className={styles.review} aria-hidden="true">
            {HINTS.map(([title, detail], i) => (
              <div key={title} className={styles.hint}>
                <i>{i + 1}</i>
                <div>
                  <b>{title}</b>
                  <p>{detail}</p>
                </div>
              </div>
            ))}
          </div>
        </article>
        <article className={`${styles.card} ${styles.cream}`}>
          <div className={styles.bottom}>
            <h3 className={styles.name}>Was als<br />Nächstes?</h3>
            <p className={styles.text}>Wir entwickeln weitere Lösungen. Erzählt uns, wo es bei euch klemmt.</p>
            <a href="mailto:livio.thoma@tracebuild.ch" className={styles.button}>Kontakt →</a>
          </div>
        </article>
      </div>
    </div>
  );
}
