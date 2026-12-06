"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { PORTAL_MAIN_NAV, PORTAL_SECTIONS } from "@/lib/portal-nav";
import PortalIcon from "./PortalIcon";
import styles from "./portal.module.css";

type Props = {
  name: string;
  email: string;
  roleLabel: string;
  initials: string;
  children: React.ReactNode;
};

export default function PortalShell({ name, email, roleLabel, initials, children }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    setOpen(false);
    setMenu(false);
  }, [pathname]);

  async function logout() {
    await createClient().auth.signOut();
    router.push("/portal/login");
    router.refresh();
  }

  const mainNav = PORTAL_MAIN_NAV.map((slug) => PORTAL_SECTIONS.find((s) => s.slug === slug)!);
  const settings = PORTAL_SECTIONS.find((s) => s.slug === "einstellungen")!;
  const isStart = pathname === "/portal";

  return (
    <div className={styles.shell} data-open={open ? "true" : "false"}>
      <header className={styles.topbar}>
        <button type="button" className={styles.burger} onClick={() => setOpen((v) => !v)} aria-label={open ? "Menü schliessen" : "Menü öffnen"} aria-expanded={open}>
          <PortalIcon name={open ? "close" : "menu"} className={styles.icon} />
        </button>
        <span className={styles.topbarBrand}>TRACEBUILD</span>
      </header>

      <aside className={styles.sidebar} aria-label="Unternehmens-Hub">
        <Link href="/portal" className={styles.brand}>
          <Image src="/landing/logo-tb-beige.svg" alt="" width={26} height={40} className={styles.brandMark} priority />
          <span className={styles.brandText}>
            <span className={styles.brandName}>TRACEBUILD</span>
            <span className={styles.brandSub}>Unternehmens-Hub</span>
          </span>
        </Link>

        <nav className={styles.nav}>
          <Link href="/portal" className={styles.navItem} aria-current={isStart ? "page" : undefined}>
            <PortalIcon name="home" className={styles.navIcon} />
            Start
          </Link>
          {mainNav.map((s) => {
            const href = `/portal/${s.slug}`;
            return (
              <Link key={s.slug} href={href} className={styles.navItem} aria-current={pathname === href ? "page" : undefined}>
                <PortalIcon name={s.icon} className={styles.navIcon} />
                {s.label}
              </Link>
            );
          })}
        </nav>

        <div className={styles.sidebarBottom}>
          <Link
            href={`/portal/${settings.slug}`}
            className={styles.navItem}
            aria-current={pathname === `/portal/${settings.slug}` ? "page" : undefined}
          >
            <PortalIcon name={settings.icon} className={styles.navIcon} />
            {settings.label}
          </Link>

          <div className={styles.userWrap}>
            <button type="button" className={styles.user} onClick={() => setMenu((v) => !v)} aria-expanded={menu} aria-haspopup="menu">
              <span className={styles.avatar} aria-hidden="true">
                {initials}
              </span>
              <span className={styles.userText}>
                <span className={styles.userName}>{name || email}</span>
                <span className={styles.userRole}>{roleLabel}</span>
              </span>
              <PortalIcon name="chevron" className={styles.userChevron} />
            </button>
            {menu && (
              <div className={styles.menu} role="menu">
                <Link href="/" className={styles.menuItem} role="menuitem">
                  <PortalIcon name="globe" className={styles.menuIcon} />
                  Zur Website
                </Link>
                <button type="button" className={styles.menuItem} role="menuitem" onClick={logout}>
                  <PortalIcon name="logout" className={styles.menuIcon} />
                  Abmelden
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>

      {open && <button type="button" className={styles.scrim} aria-label="Menü schliessen" onClick={() => setOpen(false)} />}

      <main className={styles.main}>{children}</main>
    </div>
  );
}
