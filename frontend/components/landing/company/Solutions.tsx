import Image from "next/image";
import Link from "next/link";
import styles from "./Company.module.css";

export default function Solutions() {
  return (
    <section id="loesungen" data-screen-label="03 Lösungen" data-theme="light" className={styles.solutions}>
      <div className={styles.inner}>
        <span className={styles.pillLight}>Lösungen</span>
        <h2 className={styles.title}>Unsere Software-Lösungen</h2>
        <div className={styles.grid}>
          <article className={styles.featured} data-card="" data-theme="dark">
            <div className={styles.featuredBody}>
              <span className={styles.badge}>Verfügbar</span>
              <h3 className={styles.productName}>
                <Image src="/landing/logo-tb.svg" alt="" width={28} height={43} className={styles.productMark} />
                TraceBuild Architect
              </h3>
              <p className={styles.productText}>
                Pläne als PDF hochladen, gegen geltende Normen prüfen lassen und Abweichungen in einer klaren
                Übersicht sehen. Ihre Zeichnung bleibt unverändert, die Freigabe liegt bei Ihnen.
              </p>
              <ul className={styles.points}>
                <li>KI-Planprüfung gegen Normen und Vorschriften</li>
                <li>Normen-Datenbank für Ihr Unternehmen</li>
                <li>Verschlüsselt · DSG-konform</li>
              </ul>
              <Link href="/architekt" className={styles.open}>
                Architect öffnen →
              </Link>
            </div>
            <div className={styles.featuredMedia}>
              <Image
                src="/landing/problem-plan.png"
                alt="Bauplan mit rot markierter Abweichung"
                fill
                sizes="(max-width: 700px) 100vw, 640px"
                className={styles.featuredImage}
              />
            </div>
          </article>
          <article className={styles.soon} data-card="">
            <span className={`${styles.badge} ${styles.badgeSoon}`}>In Entwicklung</span>
            <h3 className={styles.soonTitle}>Weitere Lösungen</h3>
            <p className={styles.soonText}>Weitere KI-Anwendungen für Fachbereiche sind in Planung.</p>
          </article>
        </div>
      </div>
    </section>
  );
}
