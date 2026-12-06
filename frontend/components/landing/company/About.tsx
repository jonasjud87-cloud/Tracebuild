import Image from "next/image";
import styles from "./Company.module.css";

const FACTS = [
  { k: "Sitz", v: "Mels SG, Schweiz", img: "/landing/company/sitz.svg" },
  { k: "Gründer", v: "Zwei, mit einer gemeinsamen Vision", img: "/landing/company/gruender.svg" },
  { k: "Erste Lösung", v: "TRACEBUILD Architect", img: "/landing/company/loesung.svg" },
] as const;

export default function About() {
  return (
    <section id="unternehmen" data-screen-label="03 Unternehmen" data-theme="light" className={styles.about}>
      <div className={styles.inner}>
        <span className={styles.pillLight}>Das Unternehmen</span>
        <div className={styles.aboutGrid}>
          <h2 className={styles.title}>Ein Unternehmen. Mehrere Lösungen.</h2>
          <div className={styles.aboutText}>
            <p>
              TRACEBUILD ist ein Schweizer Softwareunternehmen. Wir entwickeln Lösungen, die Fachpersonen im Alltag
              konkret entlasten – mit klaren, nachvollziehbaren Ergebnissen statt Black Box.
            </p>
            <p>
              Aus einer ersten Anwendung wird ein wachsendes Angebot: Jede Lösung entsteht aus einem echten Problem
              und wird gemeinsam mit denen weiterentwickelt, die sie nutzen.
            </p>
          </div>
        </div>
        <div className={styles.aboutImage}>
          <Image
            src="/landing/company/unternehmen.svg"
            alt=""
            fill
            unoptimized
            sizes="(max-width: 1280px) 100vw, 1280px"
            className={styles.aboutImg}
          />
        </div>
        <dl className={styles.facts}>
          {FACTS.map((f) => (
            <div key={f.k} className={styles.fact} data-card="">
              <div className={styles.factMedia}>
                <Image src={f.img} alt="" fill unoptimized sizes="(max-width: 700px) 100vw, 400px" className={styles.factImg} />
              </div>
              <div className={styles.factBody}>
                <dt className={styles.factKey}>{f.k}</dt>
                <dd className={styles.factValue}>{f.v}</dd>
              </div>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
