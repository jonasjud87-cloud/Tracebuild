import SolutionAccordion, { type Solution } from "./SolutionAccordion";
import styles from "./Company.module.css";

const SOLUTIONS: Solution[] = [
  {
    id: "architect",
    name: "TRACEBUILD Architect",
    tag: "Normenauskunft und Planprüfung",
    status: "Verfügbar",
    accent: "#d9a273",
    description:
      "Von der ersten Abklärung bis zum fertigen Plan: TRACEBUILD Architect zeigt, welche Richtlinien auf Ihrer Parzelle gelten, beantwortet Fragen dazu im KI-Chat und prüft danach Ihre Pläne gegen die Normen. Die Freigabe liegt bei Ihnen.",
    points: [
      { label: "Vorab:", text: "Normenblatt mit den geltenden Richtlinien pro Parzelle" },
      { label: "Im Gespräch:", text: "KI-Chat für Fragen zu Vorschriften" },
      { label: "Danach:", text: "Planprüfung gegen Normen und Vorschriften" },
      { label: "Sicher:", text: "verschlüsselt und DSG-konform" },
    ],
    href: "/architekt?intro=1",
    cta: "Architect öffnen →",
    image: "/landing/problem-plan.png",
    imageAlt: "Bauplan mit rot markierter Abweichung",
  },
];

export default function Solutions() {
  return (
    <section id="loesungen" data-screen-label="03 Lösungen" data-theme="dark" className={styles.solutions}>
      <div className={styles.inner}>
        <span className={styles.pillDark}>Lösungen</span>
        <h2 className={styles.title}>Unsere Software-Lösungen</h2>
        <SolutionAccordion items={SOLUTIONS} />
      </div>
    </section>
  );
}
