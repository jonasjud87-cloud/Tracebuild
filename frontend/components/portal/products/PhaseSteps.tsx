import PortalIcon from "@/components/portal/PortalIcon";
import type { ProductPhase } from "@/lib/products/types";
import styles from "./products.module.css";

const STEPS: { phase: ProductPhase; label: string }[] = [
  { phase: "idee", label: "Idee" },
  { phase: "entwicklung", label: "Entwicklung" },
  { phase: "beta", label: "Beta / Pilot" },
  { phase: "live", label: "Live" },
];

export default function PhaseSteps({ phase }: { phase: ProductPhase }) {
  const current = STEPS.findIndex((s) => s.phase === phase);
  return (
    <section className={styles.section}>
      <div className={styles.sectionHead}>
        <h2 className={styles.sectionTitle}>Produktentwicklung</h2>
        {phase === "pausiert" && <span className={styles.badge}>Pausiert</span>}
      </div>
      <div className={styles.steps}>
        {STEPS.map((s, i) => {
          const state = phase === "pausiert" ? "planned" : i < current ? "reached" : i === current ? "active" : "planned";
          return (
            <div key={s.phase} className={styles.step} data-state={state}>
              <span className={styles.dot}>{state === "reached" && <PortalIcon name="check" />}</span>
              <span className={styles.stepName}>{s.label}</span>
              <span className={styles.stepNote}>{state === "active" ? "Aktuell" : state === "reached" ? "Abgeschlossen" : "Geplant"}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
