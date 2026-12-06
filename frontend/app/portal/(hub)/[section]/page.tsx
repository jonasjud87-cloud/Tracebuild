import { notFound } from "next/navigation";
import PortalIcon from "@/components/portal/PortalIcon";
import { findPortalSection } from "@/lib/portal-nav";
import styles from "@/components/portal/portal.module.css";

export default function PortalSectionPage({ params }: { params: { section: string } }) {
  const section = findPortalSection(params.section);
  if (!section) notFound();

  return (
    <div className={styles.page}>
      <p className={styles.eyebrow}>Unternehmens-Hub</p>
      <h1 className={styles.sectionTitle}>{section.label}</h1>
      <div className={styles.placeholder}>
        <PortalIcon name={section.icon} className={styles.placeholderIcon} />
        <h2 className={styles.placeholderTitle}>In Aufbau</h2>
        <p className={styles.placeholderText}>{section.hint}</p>
      </div>
    </div>
  );
}
