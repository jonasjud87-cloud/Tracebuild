import Image from "next/image";
import Link from "next/link";
import AnchorLink from "@/components/landing/v3/AnchorLink";
import styles from "@/components/landing/v3/Footer.module.css";

const MAIL = "info@tracebuild.ch";

export default function CompanyFooter() {
  return (
    <footer id="kontakt" data-screen-label="07 Footer" className={styles.footer}>
      <div className={styles.inner}>
        <div className={styles.cta}>
          <Image src="/landing/logo-tb-beige.svg" alt="TraceBuild" width={113} height={172} className={styles.logo} />
          <h2 className={styles.title}>Lassen Sie uns sprechen.</h2>
          <p className={styles.lead}>
            Fragen zu unseren Lösungen oder eine Idee für eine Zusammenarbeit? Wir freuen uns auf Ihre Nachricht.
          </p>
          <div className={styles.actions}>
            <a href={`mailto:${MAIL}?subject=TraceBuild%20-%20Kontakt`} className={styles.primary}>
              Kontakt aufnehmen →
            </a>
            <Link href="/architekt" className={styles.secondary}>
              TraceBuild Architect
            </Link>
          </div>
        </div>
        <div className={styles.columns}>
          <div>
            <div className={styles.brand}>
              <Image src="/landing/logo-tb-beige.svg" alt="" width={28} height={43} className={styles.mark} />
              TraceBuild
            </div>
            <p className={styles.about}>KI-Softwarelösungen für Fachbereiche. Verschlüsselt · DSG-konform.</p>
          </div>
          <div>
            <h3 className={styles.heading}>Lösungen</h3>
            <div className={styles.links}>
              <Link href="/architekt" className={styles.link}>
                TraceBuild Architect
              </Link>
            </div>
          </div>
          <div>
            <h3 className={styles.heading}>Unternehmen</h3>
            <div className={`${styles.links} ${styles.linksStart}`}>
              <AnchorLink href="#team" className={styles.link}>
                Team
              </AnchorLink>
              <a href={`mailto:${MAIL}`} className={styles.link}>
                Kontakt
              </a>
              <Link href="/impressum" className={styles.link}>
                Impressum
              </Link>
              <Link href="/datenschutz" className={styles.link}>
                Datenschutz
              </Link>
              <Link href="/login" className={styles.link}>
                Anmelden
              </Link>
            </div>
          </div>
        </div>
        <div className={styles.legal}>
          © 2026 TraceBuild · Mels SG ·{" "}
          <Link href="/impressum" className={styles.legalLink}>
            Impressum
          </Link>{" "}
          ·{" "}
          <Link href="/datenschutz" className={styles.legalLink}>
            Datenschutz
          </Link>
        </div>
      </div>
    </footer>
  );
}
