import Image from "next/image";
import Link from "next/link";
import PortalIcon from "./PortalIcon";
import type { PortalIconName } from "@/lib/portal-nav";
import styles from "./portal.module.css";

const HERO_IMAGE = "/landing/hero-company.png";

const ACTIONS: { href: string; icon: PortalIconName; title: string; text: string }[] = [
  { href: "/portal/projekte", icon: "layers", title: "Projekt öffnen", text: "Bestehende Projekte verwalten" },
  { href: "/portal/agents", icon: "sparkle", title: "Agent starten", text: "KI-Unterstützung für deine Aufgaben" },
  { href: "/portal/dokumente", icon: "file", title: "Dokument hochladen", text: "Pläne, Normen oder Unterlagen analysieren" },
  { href: "/portal/team", icon: "users", title: "Team & Organisation", text: "Mitglieder, Rollen und Zugriffe verwalten" },
];

const QUICK: { href: string; icon: PortalIconName; label: string }[] = [
  { href: "/portal/projekte", icon: "folder", label: "Projekte" },
  { href: "/portal/aufgaben", icon: "check", label: "Aufgaben" },
  { href: "/portal/analysen", icon: "chart", label: "Analysen" },
  { href: "/portal/finanzen", icon: "finance", label: "Finanzen" },
  { href: "/portal/termine", icon: "calendar", label: "Termine" },
];

const NOTICES: { icon: PortalIconName; title: string; text: string; tag: string }[] = [
  { icon: "rocket", title: "Pilotphase Architekturbüros", text: "Feedback bis Freitag einholen.", tag: "Heute" },
  { icon: "layers", title: "Normendatenbank", text: "Update & Synchronisation läuft.", tag: "In Arbeit" },
  { icon: "users", title: "Team", text: "Neues Mitglied eingetroffen.", tag: "Vor 2 Std" },
];

export default function PortalStart({ first }: { first: string }) {
  return (
    <div className={styles.start}>
      <div className={styles.heroBg} aria-hidden="true">
        <Image src={HERO_IMAGE} alt="" fill priority sizes="100vw" className={styles.heroImg} />
        <div className={styles.heroShade} />
      </div>

      <div className={styles.page}>
        <p className={styles.eyebrow}>Unternehmens-Hub</p>
        <h1 className={styles.welcome}>{first ? `Willkommen zurück, ${first}.` : "Willkommen zurück."}</h1>
        <p className={styles.lead}>Das zentrale Hub für unsere Projekte, unser Team und die Weiterentwicklung von TRACEBUILD.</p>

        <div className={styles.search} role="search" title="Kommt bald">
          <PortalIcon name="search" className={styles.searchIcon} />
          <input className={styles.searchInput} placeholder="Suchen, erstellen oder mit einem Agent sprechen …" disabled aria-label="Suche (in Aufbau)" />
          <kbd className={styles.kbd}>Ctrl K</kbd>
        </div>

        <div className={styles.actions}>
          {ACTIONS.map((a) => (
            <Link key={a.title} href={a.href} className={styles.action}>
              <span className={styles.actionTop}>
                <PortalIcon name={a.icon} className={styles.actionIcon} />
                <span className={styles.actionArrow}>
                  <PortalIcon name="arrow" className={styles.arrowIcon} />
                </span>
              </span>
              <span className={styles.actionTitle}>{a.title}</span>
              <span className={styles.actionText}>{a.text}</span>
            </Link>
          ))}
        </div>

        <div className={styles.lower}>
          <section aria-labelledby="quick-title" className={styles.quick}>
            <div className={styles.rowHead}>
              <h2 id="quick-title" className={styles.h2}>
                Schnellzugriff
              </h2>
              <Link href="/admin" className={styles.ghost}>
                <PortalIcon name="chart" className={styles.ghostIcon} />
                Dashboard öffnen
                <PortalIcon name="arrow" className={styles.ghostIcon} />
              </Link>
            </div>
            <div className={styles.tiles}>
              {QUICK.map((q) => (
                <Link key={q.label} href={q.href} className={styles.tile}>
                  <PortalIcon name={q.icon} className={styles.tileIcon} />
                  {q.label}
                </Link>
              ))}
            </div>
          </section>

          <section aria-labelledby="notices-title" className={styles.notices}>
            <div className={styles.rowHead}>
              <h2 id="notices-title" className={styles.h2}>
                Aktuelle Hinweise
              </h2>
              <span className={styles.sample}>Beispieldaten</span>
            </div>
            <ul className={styles.noticeList}>
              {NOTICES.map((n) => (
                <li key={n.title} className={styles.notice}>
                  <PortalIcon name={n.icon} className={styles.noticeIcon} />
                  <span className={styles.noticeText}>
                    <span className={styles.noticeTitle}>{n.title}</span>
                    <span className={styles.noticeSub}>{n.text}</span>
                  </span>
                  <span className={styles.tag}>{n.tag}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
