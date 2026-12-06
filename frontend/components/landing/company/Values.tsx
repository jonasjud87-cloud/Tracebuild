import Image from "next/image";
import styles from "./Company.module.css";

const VALUES = [
  { n: "01", t: "Qualität", d: "Wir liefern erst, was wir selbst überzeugend finden – in jedem Detail.", img: "/landing/company/wert-qualitaet.svg" },
  { n: "02", t: "Verantwortung", d: "Technologie unterstützt Menschen. Die Entscheidung bleibt bei ihnen.", img: "/landing/company/wert-verantwortung.svg" },
  { n: "03", t: "Vertrauen", d: "Transparenz und Datensicherheit sind die Grundlage jeder unserer Lösungen.", img: "/landing/company/wert-vertrauen.svg" },
  { n: "04", t: "Praxisnähe", d: "Wir entwickeln für den echten Arbeitsalltag und gemeinsam mit denen, die unsere Lösungen nutzen.", img: "/landing/company/wert-praxis.svg" },
] as const;

export default function Values() {
  return (
    <section id="werte" data-screen-label="05 Werte" className={styles.values}>
      <div className={styles.inner}>
        <span className={styles.pillDark}>Unsere Werte</span>
        <h2 className={styles.title}>Wofür TRACEBUILD steht.</h2>
        <div className={styles.valueGrid}>
          {VALUES.map((v) => (
            <div key={v.n} className={styles.value} data-card="">
              <div className={styles.valueMedia}>
                <Image src={v.img} alt="" fill unoptimized sizes="(max-width: 700px) 100vw, 300px" className={styles.valueImg} />
              </div>
              <div className={styles.valueBody}>
                <span className={styles.valueNum}>{v.n}</span>
                <h3 className={styles.valueTitle}>{v.t}</h3>
                <p className={styles.valueText}>{v.d}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
