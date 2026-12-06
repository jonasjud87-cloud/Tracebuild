import styles from "./Company.module.css";

export default function About() {
  return (
    <section id="unternehmen" data-screen-label="02 Unternehmen" className={styles.about}>
      <span className={styles.pillDark}>Das Unternehmen</span>
      <h2 className={styles.title}>Ein Unternehmen. Mehrere KI-Lösungen.</h2>
      <p className={styles.lead}>
        TraceBuild ist ein Schweizer Unternehmen für die Entwicklung von KI-Software. Wir bauen Lösungen, die
        Fachpersonen konkret entlasten – mit klaren Ergebnissen statt Black Box. Unser Sitz ist in Mels SG.
      </p>
    </section>
  );
}
