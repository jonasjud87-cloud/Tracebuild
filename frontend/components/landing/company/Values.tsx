import styles from "./Company.module.css";

const VALUES = [
  { n: "01", t: "Qualität", d: "Wir liefern erst, was wir selbst überzeugend finden – in jedem Detail." },
  { n: "02", t: "Verantwortung", d: "Technologie unterstützt Menschen. Die Entscheidung bleibt bei ihnen." },
  { n: "03", t: "Vertrauen", d: "Transparenz und Datensicherheit sind die Grundlage jeder unserer Lösungen." },
  { n: "04", t: "Praxisnähe", d: "Wir entwickeln für den echten Arbeitsalltag und gemeinsam mit denen, die unsere Lösungen nutzen." },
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
              <span className={styles.valueNum}>{v.n}</span>
              <h3 className={styles.valueTitle}>{v.t}</h3>
              <p className={styles.valueText}>{v.d}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
