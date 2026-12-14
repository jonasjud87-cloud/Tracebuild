"use client";
import { useEffect, useRef, type CSSProperties } from "react";
import Dashboard from "@/components/site/Dashboard";
import { HomeLink } from "@/components/site/Company";
import s from "./architect.module.css";
import Funktionen from "./Funktionen";

const at = (i: number) => ({ "--i": i }) as CSSProperties;

const STEPS = [
  ["01", "PDF hochladen", "Tracebuild prüft den Plan gegen relevante Normen und Vorschriften."],
  ["02", "Klare Übersicht", "Sie erkennen sofort, was passt, kritisch ist oder geprüft werden sollte."],
  ["03", "Volle Kontrolle", "Ihre Zeichnung bleibt unverändert. Die Freigabe liegt bei Ihnen."],
];

const ART = [
  // PDF zeichnet sich, Pfeil laedt hoch
  <svg key="pdf" viewBox="0 0 160 180" className={s.art} aria-hidden="true">
    <path pathLength="1" d="M30 12H100L134 46V168H30Z" />
    <path pathLength="1" d="M100 12V46H134" />
    <path pathLength="1" d="M82 90V54M66 70L82 54L98 70" className={s.lift} />
    <rect x="14" y="108" width="108" height="40" rx="8" className={s.fill} />
    <text x="68" y="137" textAnchor="middle" className={s.pdf}>PDF</text>
  </svg>,
  // drei Befunde schieben nacheinander herein
  <svg key="liste" viewBox="0 0 160 180" className={s.art} aria-hidden="true">
    {[["#2ee87f", "Passt"], ["#ff5a4f", "Kritisch"], ["#ff9500", "Prüfen"]].map(([color, label], i) => (
      <g key={label} className={s.row} style={at(i)}>
        <rect x="6" y={20 + i * 50} width="148" height="40" rx="12" className={s.pill} />
        <circle cx="28" cy={40 + i * 50} r="7" fill={color} stroke="none" />
        <text x="46" y={46 + i * 50}>{label}</text>
      </g>
    ))}
  </svg>,
  // Plan bleibt unveraendert, Haken fuer die Freigabe
  <svg key="frei" viewBox="0 0 160 180" className={s.art} aria-hidden="true">
    <path pathLength="1" d="M18 20H128V150H18Z" />
    <path pathLength="1" d="M36 40H110V112H36ZM36 78H74V112M74 40V62H110" />
    <circle cx="118" cy="140" r="32" className={s.fill} />
    <path pathLength="1" d="M104 141L114 151L134 129" className={s.check} />
  </svg>,
];

const QUALITY = [
  ["Eure Daten sind sicher.", "Verschlüsselt und zugriffskontrolliert", "security"],
  ["Tracebuild prüft. Sie entscheiden.", "Am Plan ändert sich nichts, die Freigabe bleibt bei Ihnen", "decision"],
  ["Ändert sich was, sagen wir Bescheid.", "Wir behalten die Vorgaben für Sie im Auge", "model"],
];

export default function Szenen() {
  const ref = useRef<HTMLDivElement>(null);

  // je Szene: --in = hereinscrollen, --p = waehrend sie stehen bleibt (je 0 bis 1)
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const scenes = ref.current!.querySelectorAll<HTMLElement>("section");
    const clamp = (v: number) => Math.min(Math.max(v, 0), 1).toFixed(4);
    let frame = 0;
    const draw = () => {
      const vh = window.innerHeight;
      scenes.forEach((el) => {
        const box = el.getBoundingClientRect();
        el.style.setProperty("--in", clamp(1 - box.top / vh));
        el.style.setProperty("--p", clamp(-box.top / Math.max(box.height - vh, 1)));
      });
      // ueber dem hellen Blatt Logo und Menue dunkel faerben (nicht bei offenem Menue)
      const header = document.querySelector<HTMLElement>("header")!;
      const light = Array.from(scenes).some((el) => {
        if (!el.classList.contains(s.steps) && !("light" in el.dataset)) return false;
        const box = el.getBoundingClientRect();
        return box.top < 40 && box.bottom > 40;
      });
      header.style.filter = light && !header.nextElementSibling?.className.includes("show") ? "invert(1)" : "";
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div ref={ref}>
      <section className={s.hero}>
        <div className={s.pin}>
          <div className={s.photo} />
          <div className={s.heroText}>
            <p className={s.label}>Tracebuild Architect</p>
            <h1>Normen einhalten.</h1>
            <p>Tracebuild prüft Ihre Zeichnungen, gleicht sie mit geltenden Normen und Vorschriften ab und macht Abweichungen sichtbar.</p>
            <a href="mailto:info@tracebuild.ch?subject=Demo%20Tracebuild%20Architect" className={s.button}>Demo anfragen</a>
            <HomeLink className={s.back}>Zur Unternehmensseite</HomeLink>
          </div>
        </div>
      </section>

      <section id="problem" data-stop="1" className={s.problem}>
        <div className={s.pin}>
          <div className={s.split}>
            <div>
              <p className={s.label}>Das Problem</p>
              <h2>Ein übersehener Grenzabstand kostet Wochen.</h2>
              <p>Normen sind komplex und ändern sich laufend. Abweichungen werden oft zu spät erkannt.</p>
            </div>
            <figure className={s.plan}>
              <img src="/landing/problem-plan.png" alt="Bauplan mit rot markierter Abweichung" />
              <i className={s.scan} />
              <span className={s.tag}>Grenzabstand prüfen</span>
            </figure>
          </div>
        </div>
      </section>

      <section id="ansatz" className={s.steps}>
        <div className={s.pin}>
          <p className={s.label}>Der Ansatz</p>
          <h2>Planprüfung, die mitdenkt</h2>
          <div className={s.deck}>
            {STEPS.map(([n, title, text], i) => (
              <article key={n} style={at(i)}>
                <div>
                  <b>{n}</b>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
                {ART[i]}
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="produkt" className={s.product}>
        <div className={s.pin}>
          <h2>Plan und Vorgaben auf einen Blick.</h2>
          <div className={s.screen}><Dashboard /></div>
          <p className={s.note}>Beispieldaten zur Veranschaulichung, frei erfunden und nicht rechtsverbindlich.</p>
        </div>
      </section>

      <Funktionen />

      <section id="qualitaet" className={s.quality}>
        <div className={s.pin}>
          <p className={s.label}>Qualität</p>
          <h2>Unser Anspruch</h2>
          <div className={s.cards}>
            {QUALITY.map(([title, text, image], i) => (
              <article key={title} style={at(i)}>
                <img src={image === "model" ? "/landing/approach-model.png" : `/landing/quality-${image}.png`} alt="" />
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
