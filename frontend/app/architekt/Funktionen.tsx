"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import s from "./architect.module.css";
import f from "./funktionen.module.css";

const at = (i: number) => ({ "--i": i }) as CSSProperties;

const FEATURES = [
  ["Projektstruktur", "Pläne und Hinweise, sauber pro Projekt."],
  ["Plananalyse", "PDF hochladen, Hinweise mit Normbezug erhalten."],
  ["Normenblatt", "Die wichtigen Vorgaben zum Projekt zusammengefasst."],
  ["Normendatenbank", "Vorgaben und eigene Büroregeln griffbereit."],
  ["KI-Chat", "Fragen zum Projekt direkt stellen."],
];

/* Nachbau der Software-Ansichten mit erfundenen Beispieldaten */
const TABS = ["Plan-Analyse", "Normen", "KI Chat", "Normenblatt", "Einstellungen"];

// Projektansicht: Kopfzeile, Reiter, Fotobanner, Inhalt
const Screen = ({ tab, photo, children }: { tab: string; photo: number; children: ReactNode }) => (
  <div className={f.app}>
    <div className={f.top}>
      <img src="/landing/site/logo-white.png" alt="" />
      <span>Projekte</span>
      <b>Neubau Seeweg</b>
    </div>
    <div className={f.tabs}>
      {TABS.map((t) => <span key={t} className={t === tab ? f.tab : undefined}>{t}</span>)}
    </div>
    <div className={f.body}>
      <div className={f.banner} style={{ backgroundImage: `linear-gradient(90deg, rgba(23,24,21,.92) 35%, rgba(23,24,21,.1)), url(/landing/banner-haus-${photo}.jpg)` }}>{tab}</div>
      {children}
    </div>
  </div>
);

const Row = ({ i, k, v, tone }: { i: number; k: string; v: string; tone?: string }) => (
  <div className={`${f.row} ${f.in}`} style={at(i)}>{k}<span className={tone}>{v}</span></div>
);

const VISUALS = [
  <div key="p" className={`${f.app} ${f.dash}`}>
    <div className={f.side}>
      <img src="/landing/site/logo-white.png" alt="" />
      {["Übersicht", "Projekte", "Unternehmensnormen", "Organisation"].map((n) => (
        <span key={n} className={n === "Projekte" ? f.tab : undefined}>{n}</span>
      ))}
    </div>
    <div className={f.body}>
      <div className={f.banner} style={{ backgroundImage: "linear-gradient(90deg, rgba(23,24,21,.92) 35%, rgba(23,24,21,.1)), url(/landing/banner-haus-1.jpg)" }}>Projekte</div>
      <div className={f.card}>
        <Row i={0} k="Neubau Seeweg" v="In Arbeit" />
        <Row i={1} k="Umbau Schulhaus" v="In Arbeit" />
        <Row i={2} k="EFH Sonnenhang" v="Fertig" tone={f.ok} />
        <Row i={3} k="Wohnung Lindenhof" v="In Arbeit" />
        <Row i={4} k="MFH Bahnhofplatz" v="In Arbeit" />
      </div>
    </div>
  </div>,
  <Screen key="a" tab="Plan-Analyse" photo={3}>
    <div className={f.cols}>
      <div className={f.card}>
        <h4>Plan-Vorschau</h4>
        <div className={f.plan}>
          <svg viewBox="0 0 320 200" aria-hidden="true">
            <path d="M10 10H310V190H10Z M120 10V120 M120 160V190 M120 105H200 M235 105H310 M215 10V65" />
          </svg>
          <i className={f.scan} />
          <b className={f.in} style={{ left: "34%", top: "66%", ...at(1) }}>1</b>
          <b className={f.in} style={{ left: "70%", top: "22%", ...at(2) }}>2</b>
        </div>
      </div>
      <div className={f.card}>
        <h4>Offene Punkte</h4>
        <Row i={2} k="Tür zu schmal" v="Verstoss" tone={f.bad} />
        <Row i={3} k="Tageslicht Zimmer 2" v="Unklar" tone={f.warn} />
        <Row i={4} k="Raumhöhe" v="Konform" tone={f.ok} />
      </div>
    </div>
  </Screen>,
  <Screen key="b" tab="Normenblatt" photo={3}>
    <div className={f.cols}>
      <div className={f.card}>
        <h4>Parzelle</h4>
        <Row i={0} k="Gemeinde, Kanton" v="Musterdorf, SG" />
        <Row i={1} k="Parzelle" v="1234" />
        <Row i={2} k="Zone" v="W2" />
      </div>
      <div className={f.card}>
        <h4>Kenndaten</h4>
        <Row i={2} k="Grenzabstand" v="4.00 m" />
        <Row i={3} k="Gebäudehöhe" v="8.50 m" />
        <Row i={4} k="Ausnützungsziffer" v="0.55" />
      </div>
    </div>
  </Screen>,
  <Screen key="n" tab="Normen" photo={1}>
    <div className={f.levels}>
      {["Bund", "Kanton", "Gemeinde", "Spezialnormen"].map((l, i) => (
        <span key={l} className={`${f.in} ${i === 2 ? f.tab : ""}`} style={at(i)}>{l}</span>
      ))}
    </div>
    <div className={f.card}>
      <h4>Gemeinde</h4>
      <Row i={2} k="Baureglement Musterdorf" v="rechtskräftig" tone={f.ok} />
      <Row i={3} k="Zonenplan" v="rechtskräftig" tone={f.ok} />
      <Row i={4} k="Reglement Abstellplätze" v="Änderung offen" tone={f.warn} />
    </div>
  </Screen>,
  <Screen key="c" tab="KI Chat" photo={2}>
    <div className={`${f.card} ${f.chat}`}>
      <p className={`${f.ask} ${f.in}`} style={at(0)}>Welcher Grenzabstand gilt hier?</p>
      <p className={f.in} style={at(3)}>Laut Baureglement Musterdorf 4.00 m in der Zone W2. Bitte im Original nachprüfen.</p>
      <div className={f.input}>Stellen Sie eine Frage<span>Senden</span></div>
      <small>Nicht rechtsverbindlich</small>
    </div>
  </Screen>,
];

/* Liste links, Ausschnitt rechts; beim Scrollen kommt eine Funktion nach der anderen */
export default function Funktionen() {
  const ref = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const update = () => {
      const el = ref.current;
      if (!el) return;
      const box = el.getBoundingClientRect();
      const p = -box.top / Math.max(box.height - window.innerHeight, 1);
      setActive(Math.min(Math.max(Math.floor(p * FEATURES.length), 0), FEATURES.length - 1));
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  const go = (i: number) => {
    const el = ref.current!;
    const top = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top + ((i + 0.5) / FEATURES.length) * (el.offsetHeight - window.innerHeight), behavior: "smooth" });
  };

  return (
    <section ref={ref} id="funktionen" data-stop="0.1" data-light="" className={f.section}>
      <div className={`${s.pin} ${f.sheet}`}>
        <p className={s.label}>Funktionen</p>
        <h2>Alles zum Projekt an einem Ort.</h2>
        <ol className={f.layout}>
          {FEATURES.map(([title, text], i) => (
            <li key={title} className={i === active ? f.on : undefined}>
              <h3 onClick={() => go(i)}>{title}</h3>
              <p>{text}</p>
              <div className={f.visual}>{VISUALS[i]}</div>
            </li>
          ))}
        </ol>
        <p className={s.note}>Beispieldaten zur Veranschaulichung, frei erfunden und nicht rechtsverbindlich.</p>
      </div>
    </section>
  );
}
