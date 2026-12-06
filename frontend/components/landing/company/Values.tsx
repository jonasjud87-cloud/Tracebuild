import styles from "./Company.module.css";

const VALUES = [
  { n: "01", t: "Nachvollziehbar", d: "Jedes Ergebnis lässt sich prüfen und begründen – keine Black Box." },
  { n: "02", t: "Mensch entscheidet", d: "Unsere Software prüft und schlägt vor. Die Entscheidung bleibt bei Ihrem Team." },
  { n: "03", t: "Sicher", d: "Verschlüsselt, zugriffskontrolliert und DSG-konform. Ihre Daten bleiben Ihre Daten." },
  { n: "04", t: "Praxisnah", d: "Wir bauen für den echten Arbeitsalltag und entwickeln mit denen, die die Lösung nutzen." },
] as const;

export default function Values() {
  return (
    <section id="werte" data-screen-label="04 Werte" className={styles.values}>
      <div className={styles.inner}>
        <span className={styles.pillDark}>Unsere Werte</span>
        <h2 className={styles.title}>Wofür TraceBuild steht.</h2>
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
