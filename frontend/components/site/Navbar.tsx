"use client";
import { useEffect, useState, type MouseEvent } from "react";
import styles from "./navbar.module.css";
import { HomeLink, useCompanyOrigin } from "./Company";

const LINKS = [
  { href: "#unternehmen", label: "Unternehmen" },
  { href: "#produkte", label: "Produkte" },
  { href: "#team", label: "Team" },
  { href: "#kontakt", label: "Kontakt" },
  { href: "/login", label: "Login" },
  { href: "/impressum", label: "Impressum" },
  { href: "/datenschutz", label: "Datenschutz" },
];

/* Logo links, rechts ein Menue-Symbol, das alle Links oeffnet. */
export default function Navbar() {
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
    document.querySelector<HTMLElement>("[data-hero]")!.dataset.formed = "1";
    document.documentElement.style.overflow = "";
    const top = section.getBoundingClientRect().top + window.scrollY;
    // statische Abschnitte an den Anfang, Scroll-Abschnitte fast ans Ende
    const offset = "static" in section.dataset ? 0 : Number(section.dataset.stop ?? 0.78) * (section.offsetHeight - window.innerHeight);
    window.scrollTo({ top: top + offset, behavior: "smooth" });
  };

  return (
    <>
      <header className={styles.bar}>
        <HomeLink aria-label="Tracebuild Startseite">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/landing/site/logo-white.png" alt="Tracebuild" className={styles.logo} />
        </HomeLink>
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
        {LINKS.map((l) => (
          <a key={l.href} href={l.href} onClick={(e) => go(e, l.href)}>
            {l.label}
          </a>
        ))}
      </nav>
    </>
  );
}
