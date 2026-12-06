import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ADMIN_EMAILS } from "@/lib/auth";
import { canUsePortal } from "@/lib/portal-access";
import { jakarta as font } from "@/lib/fonts";
import PortalLogout from "@/components/portal/PortalLogout";
import styles from "./portal.module.css";

export const metadata: Metadata = {
  title: "Unternehmensportal - TRACEBUILD",
  robots: { index: false, follow: false },
};

export default async function PortalPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/portal/login");
  if (!canUsePortal(user, ADMIN_EMAILS)) redirect("/");

  return (
    <main className={`${styles.page} ${font.className}`}>
      <div className={styles.box}>
        <Image src="/landing/logo-tb-beige.svg" alt="" width={56} height={86} className={styles.mark} priority />
        <h1 className={styles.title}>Unternehmensportal</h1>
        <p className={styles.text}>Der interne Bereich von TRACEBUILD ist in Aufbau.</p>
        <p className={styles.user}>Angemeldet als {user.email}</p>
        <div className={styles.actions}>
          <Link href="/" className={styles.link}>
            Zur Website
          </Link>
          <PortalLogout className={styles.logout} />
        </div>
      </div>
    </main>
  );
}
