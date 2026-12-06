import Image from "next/image";
import Link from "next/link";
import AnchorLink from "@/components/landing/v3/AnchorLink";
import styles from "@/components/landing/v3/Navbar.module.css";

const LINKS = [
  { href: "#unternehmen", label: "Unternehmen" },
  { href: "#loesungen", label: "Lösungen" },
  { href: "#werte", label: "Werte" },
  { href: "#team", label: "Team" },
  { href: "#kontakt", label: "Kontakt" },
] as const;

export default function CompanyNavbar() {
  return (
    <header className={styles.header}>
      <AnchorLink href="#top" className={styles.brand}>
        <Image src="/landing/logo-tb.svg" alt="" width={24} height={37} priority className={styles.mark} />
        <span>TraceBuild</span>
      </AnchorLink>
      <nav className={styles.nav} aria-label="Hauptnavigation">
        {LINKS.map((l) => (
          <AnchorLink key={l.href} href={l.href} className={styles.link}>
            {l.label}
          </AnchorLink>
        ))}
        <Link href="/architekt" className={styles.login}>
          Architect →
        </Link>
      </nav>
      <div id="tb-progress" className={styles.progress} aria-hidden="true" />
    </header>
  );
}
