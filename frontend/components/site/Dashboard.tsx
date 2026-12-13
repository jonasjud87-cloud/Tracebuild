import type { CSSProperties } from "react";
import s from "./dashboard.module.css";

// Nachbau des Dashboards mit erfundenen Beispieldaten
const NAV = ["Übersicht", "Projekte", "Unternehmensnormen", "Organisation"];
const PROJECTS = [
  ["Neubau Seeweg", "Musterdorf, SG"],
  ["Umbau Schulhaus", "Beispielwil, SG"],
  ["EFH Sonnenhang", "Musterdorf, SG"],
  ["Wohnung Lindenhof", "Beispielwil, SG"],
  ["MFH Bahnhofplatz", "Musterdorf, SG"],
  ["Anbau Werkhalle", "Beispielwil, SG"],
];

const at = (i: number) => ({ "--i": i }) as CSSProperties;
// zwei Werte uebereinander: vorher / nach der Demo-Aktion
const Swap = ({ a, b, late }: { a: string; b: string; late?: boolean }) => (
  <span className={`${s.swap} ${late ? s.late : ""}`}><span>{a}</span><span>{b}</span></span>
);

export default function Dashboard() {
  return (
    <div className={s.frame} aria-hidden="true">
      <div className={s.app}>
        <aside className={s.side}>
          <img src="/landing/site/logo-white.png" alt="" />
          {NAV.map((n) => <span key={n} className={n === "Projekte" ? s.active : ""}>{n}</span>)}
        </aside>
        <div className={s.main}>
          <header className={s.head}>
            <div>
              <small>PROJEKTE</small>
              <b><Swap a="5" b="6" /> Projekte</b>
            </div>
            <span className={s.add}>+ Neues Projekt</span>
          </header>
          <div className={s.stats}>
            <div style={at(0)}><i /><b><Swap a="5" b="6" /></b>Projekte gesamt</div>
            <div style={at(1)}><i /><b><Swap a="4" b="5" /></b>In Arbeit</div>
            <div style={at(2)}><i /><b>1</b>Abgeschlossen</div>
            <div style={at(3)}><i /><b><Swap a="2" b="4" late /></b>Gefundene Fehler</div>
          </div>
          <div className={s.grid}>
            {PROJECTS.map(([name, place], i) => (
              <div key={name} className={`${s.project} ${i === 5 ? s.fresh : ""}`} style={at(i)}>
                <span className={s.badge}>
                  {i === 5 ? <><span className={s.checking}>Wird geprüft</span><span className={s.done}>2 Hinweise</span></> : i === 2 ? "Fertig" : "In Arbeit"}
                </span>
                <b>{name}</b>
                <small>{place}</small>
                <em>Bau / Architektur</em>
                {i === 5 && <u />}
              </div>
            ))}
          </div>
        </div>
        <svg className={s.cursor} viewBox="0 0 24 24"><path d="M5 3l14 9-6.2 1.2L9.5 19z" /></svg>
      </div>
    </div>
  );
}
