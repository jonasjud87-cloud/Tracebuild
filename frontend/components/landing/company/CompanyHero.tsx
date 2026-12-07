import Image from "next/image";
import AnchorLink from "@/components/landing/v3/AnchorLink";
import styles from "@/components/landing/v3/Hero.module.css";

export default function CompanyHero() {
  return (
    <section id="top" data-screen-label="01 Hero" className={styles.section}>
      <Image data-par="0.18" src="/landing/company/hero.jpg" alt="" fill priority sizes="100vw" className={styles.image} style={{ objectPosition: "50% 50%" }} />
      <div id="hero-shade" className={styles.shade} />
      <div className={styles.content}>
        <h1 className={styles.title}>
          <span style={{ fontWeight: 400 }}>We build</span>
          <br />
          <span className={styles.accent}>what’s next.</span>
        </h1>
        <p className={styles.lead}>
          Tracebuild entwickelt Softwarelösungen für Fachbereiche, in denen Genauigkeit, Nachvollziehbarkeit und
          Verantwortung zählen.
        </p>
        <div className={styles.actions}>
          <AnchorLink href="#loesungen" className={styles.primary}>
            Lösungen entdecken →
          </AnchorLink>
          <AnchorLink href="#kontakt" className={styles.secondary}>
            Kontakt
          </AnchorLink>
        </div>
      </div>
    </section>
  );
}
