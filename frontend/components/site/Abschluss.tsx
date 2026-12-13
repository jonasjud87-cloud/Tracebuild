"use client";
import FootLogo from "./FootLogo";
import styles from "@/components/site/foto.module.css";

const columns = (architect: boolean) => [
  { title: "Produkte", links: [["Tracebuild Architect", "/architekt"], ["Anleitung", "/anleitung"]] },
  { title: "Zugang", links: [architect ? ["Software-Login", "/login"] : ["Unternehmens-Login", "/portal/login"]] },
  { title: "Kontakt", links: [["livio.thoma@tracebuild.ch", "mailto:livio.thoma@tracebuild.ch"], ["jonas.jud@tracebuild.ch", "mailto:jonas.jud@tracebuild.ch"]] },
  { title: "Rechtliches", links: [["Impressum", "/impressum"], ["Datenschutz", "/datenschutz"]] },
];

/* Fussbereich: das animierte Partikellogo, darunter Links und das Licht von unten. */
export default function Abschluss({ architect = false }: { architect?: boolean }) {
  return (
    <footer className={styles.footer}>
      <div className={styles.light} aria-hidden="true" />
      <div className={styles.circle}>
        {/* data-hero: wird vom Menue beim Springen erwartet */}
        <div data-hero>
          <FootLogo />
        </div>
      </div>
      <div className={styles.columns}>
        {columns(architect).map((c) => (
          <div key={c.title}>
            <h3>{c.title}</h3>
            {c.links.map(([label, href]) => (
              <a key={label} href={href}>{label}</a>
            ))}
          </div>
        ))}
      </div>
      <div className={styles.legal}>
        <span>© 2026 Tracebuild · Mels, Schweiz</span>
        <a href="#" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Nach oben ↑</a>
      </div>
    </footer>
  );
}
