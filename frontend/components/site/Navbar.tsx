"use client";
import { useEffect, useState, type MouseEvent } from "react";
import styles from "./navbar.module.css";
import { HomeLink, useCompanyOrigin } from "./Company";

// Firmenseite und Produktseite haben je ihr eigenes Menue; die letzten zwei Links stehen klein darunter
const COMPANY_LINKS = [
  { href: "#unternehmen", label: "Unternehmen" },
  { href: "#produkte", label: "Produkte" },
  { href: "#team", label: "Team" },
  { href: "#kontakt", label: "Kontakt" },
  { href: "/portal/login", label: "Login" },
  { href: "/impressum", label: "Impressum" },
  { href: "/datenschutz", label: "Datenschutz" },
];

const ARCHITECT_LINKS = [
  { href: "#problem", label: "Problem" },
  { href: "#ansatz", label: "Ansatz" },
  { href: "#produkt", label: "Produkt" },
  { href: "#funktionen", label: "Funktionen" },
  { href: "#qualitaet", label: "Qualität" },
  { href: "#kontakt", label: "Kontakt" },
  { href: "/login", label: "Login" },
  { href: "/impressum", label: "Impressum" },
  { href: "/datenschutz", label: "Datenschutz" },
];

/* Logo links, rechts ein Menue-Symbol, das alle Links oeffnet. */
export default function Navbar({ architect = false }: { architect?: boolean }) {
  const [open, setOpen] = useState(false);
  const origin = useCompanyOrigin();

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.documentElement.style.overflow = "hidden";
    window.addEventListener("keydown", esc);
    return () => {
      document.documentElement.style.overflow = "";
      window.removeEventListener("keydown", esc);
    };
  }, [open]);

  const go = (e: MouseEvent, href: string) => {
    setOpen(false);
    if (!href.startsWith("#")) return;
    e.preventDefault();
    const section = document.querySelector(href)?.closest("section");
    if (!section) return window.location.assign(`${origin}/${href}`);
    // Haltepunkt im Hero aufheben und dorthin springen, wo der Text ganz sichtbar ist
    document.querySelector<HTMLElement>("[data-hero]")?.setAttribute("data-formed", "1");
    document.documentElement.style.overflow = "";
    const top = section.getBoundingClientRect().top + window.scrollY;
    // statische Abschnitte an den Anfang, Scroll-Abschnitte fast ans Ende
    // auf kleinen Fenstern steht die Produktseite ohne Scroll-Effekte untereinander
    const flat = architect && window.matchMedia("(max-width: 800px), (max-height: 640px), (prefers-reduced-motion: reduce)").matches;
    const offset = flat || "static" in section.dataset ? 0 : Number(section.dataset.stop ?? 0.78) * (section.offsetHeight - window.innerHeight);
    window.scrollTo({ top: top + offset, behavior: "smooth" });
  };

  return (
    <>
      <header className={styles.bar}>
        {architect ? (
          <a href="/architekt" aria-label="Tracebuild Architect" className={styles.brand}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/landing/site/logo-white.png" alt="" className={styles.logo} />
            <span>Architect</span>
          </a>
        ) : (
          <HomeLink aria-label="Tracebuild Startseite">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/landing/site/logo-white.png" alt="Tracebuild" className={styles.logo} />
          </HomeLink>
        )}
        <button
          type="button"
          className={`${styles.toggle}${open ? ` ${styles.open}` : ""}`}
          aria-label={open ? "Menü schliessen" : "Menü öffnen"}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <span />
          <span />
        </button>
      </header>
      <nav className={`${styles.menu}${open ? ` ${styles.show}` : ""}`}>
        {(architect ? ARCHITECT_LINKS : COMPANY_LINKS).map((l) => (
          <a key={l.href} href={l.href} onClick={(e) => go(e, l.href)}>
            {l.label}
          </a>
        ))}
      </nav>
    </>
  );
}
