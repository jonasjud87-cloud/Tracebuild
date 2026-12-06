import { jakarta as font } from "@/lib/fonts";
import styles from "../../(auth)/auth.module.css";

export default function PortalAuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${styles.shell} ${font.className}`}>
      <div className={styles.photo} aria-hidden="true">
        <div className={`${styles.photoImg} ${styles.photoPortal}`} />
        <div className={`${styles.photoShade} ${styles.photoShadePortal}`} />
      </div>
      <div className={styles.stage}>
        <div className={styles.slot}>{children}</div>
      </div>
    </div>
  );
}
