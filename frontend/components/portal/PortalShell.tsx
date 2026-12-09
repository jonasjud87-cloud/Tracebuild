"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, LayoutGroup, MotionConfig, motion, type Variants } from "framer-motion";
import { createClient } from "@/lib/supabase/client";
import { PORTAL_SECTIONS, type PortalIconName } from "@/lib/portal-nav";
import CommandPalette from "./CommandPalette";
import PortalIcon from "./PortalIcon";
import CommNotifier from "./comm/CommNotifier";
import { COMM_READ_EVENT } from "./comm/useComm";
import { HUB_INTRO_KEY, HUB_OPEN_SEARCH, NOTICES, OPEN_TASKS } from "./portal-data";
import styles from "./portal.module.css";

type Props = {
  name: string;
  email: string;
  roleLabel: string;
  initials: string;
  children: React.ReactNode;
};

type NavEntry = { href: string; label: string; icon: PortalIconName; badge: number };
type NavGroup = { label: string; items: NavEntry[] };

const STORAGE_KEY = "tb-portal-collapsed";
const BADGES: Record<string, number> = { aufgaben: OPEN_TASKS };
const GROUP_DEFS: { label: string; slugs: string[] }[] = [
  { label: "Haupt", slugs: ["", "kommunikation", "aufgaben", "kalender"] },
  { label: "Geschäft", slugs: ["projekte", "produkte", "finanzen"] },
  { label: "Team", slugs: ["team", "agents"] },
  { label: "Workspace", slugs: ["ressourcen", "dokumente", "entwicklung"] },
];

const listVariants: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.035, delayChildren: 0.12 } } };
const itemVariants: Variants = {
  hidden: { opacity: 0, x: -14 },
  show: { opacity: 1, x: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } },
};

function buildGroups(): NavGroup[] {
  return GROUP_DEFS.map((g) => ({
    label: g.label,
    items: g.slugs.map((slug) => {
      if (slug === "") return { href: "/portal", label: "Übersicht", icon: "home" as const, badge: 0 };
      const s = PORTAL_SECTIONS.find((x) => x.slug === slug)!;
      return { href: `/portal/${slug}`, label: s.label, icon: s.icon, badge: BADGES[slug] ?? 0 };
    }),
  }));
}

const GROUPS = buildGroups();

export default function PortalShell({ name, email, roleLabel, initials, children }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [menu, setMenu] = useState(false);
  const [bell, setBell] = useState(false);
  const [palette, setPalette] = useState(false);
  const [today, setToday] = useState("");
  const [commUnread, setCommUnread] = useState(0);
  const [snap, setSnap] = useState<"" | "collapse" | "expand">("");
  const [tip, setTip] = useState<{ label: string; x: number; y: number } | null>(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const res = await fetch("/api/portal/comm/unread", { cache: "no-store" });
        const json = await res.json();
        if (alive && json?.data) setCommUnread(Number(json.data.total) || 0);
      } catch {}
    };
    void load();
    const timer = window.setInterval(load, 45000);
    window.addEventListener(COMM_READ_EVENT, load);
    return () => {
      alive = false;
      window.clearInterval(timer);
      window.removeEventListener(COMM_READ_EVENT, load);
    };
  }, []);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(STORAGE_KEY) === "1") setCollapsed(true);
    } catch {}
  }, []);

  const toggleCollapsed = useCallback(() => {
    setTip(null);
    setCollapsed((v) => {
      const next = !v;
      try {
        window.localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
      } catch {}
      setSnap(next ? "collapse" : "expand");
      return next;
    });
  }, []);

  useEffect(() => {
    if (!snap) return;
    const t = window.setTimeout(() => setSnap(""), 600);
    return () => window.clearTimeout(t);
  }, [snap]);

  useEffect(() => {
    setOpen(false);
    setMenu(false);
    setBell(false);
  }, [pathname]);

  useEffect(() => {
    setToday(new Intl.DateTimeFormat("de-CH", { weekday: "short", day: "numeric", month: "short", year: "numeric" }).format(new Date()));
  }, []);

  useEffect(() => {
    const open = () => setPalette(true);
    window.addEventListener(HUB_OPEN_SEARCH, open);
    return () => window.removeEventListener(HUB_OPEN_SEARCH, open);
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!(e.metaKey || e.ctrlKey)) return;
      const k = e.key.toLowerCase();
      if (k === "k") {
        e.preventDefault();
        setPalette((v) => !v);
      } else if (k === "b") {
        e.preventDefault();
        toggleCollapsed();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleCollapsed]);

  async function logout() {
    try {
      window.sessionStorage.removeItem(HUB_INTRO_KEY);
    } catch {}
    await createClient().auth.signOut();
    router.push("/portal/login");
    router.refresh();
  }

  const isActive = (href: string) => (href === "/portal" ? pathname === "/portal" : pathname === href || pathname.startsWith(`${href}/`));
  const settings = PORTAL_SECTIONS.find((s) => s.slug === "einstellungen")!;
  const settingsHref = `/portal/${settings.slug}`;

  const showTip = (label: string) => (e: React.MouseEvent | React.FocusEvent) => {
    if (!collapsed || !window.matchMedia("(min-width: 901px)").matches) return;
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setTip({ label, x: r.right + 16, y: r.top + r.height / 2 });
  };
  const hideTip = () => setTip(null);

  const spot = (e: React.MouseEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className={styles.shell} data-open={open ? "true" : "false"} data-collapsed={collapsed ? "true" : "false"} data-surface={pathname.startsWith("/portal/produkte") || pathname.startsWith("/portal/team") ? "white" : "cream"} data-light={(pathname.startsWith("/portal/kommunikation") || pathname.startsWith("/portal/produkte") || pathname.startsWith("/portal/team")) ? "true" : "false"}>
        <header className={styles.topbar}>
          <button type="button" className={styles.burger} onClick={() => setOpen((v) => !v)} aria-label={open ? "Menü schliessen" : "Menü öffnen"} aria-expanded={open}>
            <PortalIcon name={open ? "close" : "menu"} className={styles.icon} />
          </button>
          <span className={styles.topbarBrand}>TRACEBUILD</span>
        </header>

        <aside className={styles.sidebar} aria-label="Unternehmens-Hub" onMouseMove={spot} onMouseLeave={hideTip}>
          <span className={styles.spot} aria-hidden="true" />

          <button
            type="button"
            className={styles.collapseBtn}
            onClick={toggleCollapsed}
            onMouseEnter={showTip(collapsed ? "Menü ausklappen (Strg+B)" : "")}
            onMouseLeave={hideTip}
            aria-label={collapsed ? "Menü ausklappen" : "Menü einklappen"}
            aria-expanded={!collapsed}
          >
            <PortalIcon name="chevron" className={styles.collapseIcon} />
          </button>

          <div className={styles.sbHead}>
            <Link href="/portal" className={styles.brand}>
              <Image src="/landing/logo-tb-beige.svg" alt="" width={26} height={40} className={styles.brandMark} priority />
              <span className={styles.brandText}>
                <span className={styles.brandName}>TRACEBUILD</span>
                <span className={styles.brandSub}>Unternehmens-Hub</span>
              </span>
            </Link>
          </div>

          <button type="button" className={styles.ask} onClick={() => setPalette(true)} onMouseEnter={showTip("Suchen oder fragen (Strg+K)")} onMouseLeave={hideTip} aria-label="Suchen oder fragen">
            <span className={styles.orb}>
              <Image src="/landing/logo-tb.svg" alt="" width={24} height={37} className={styles.orbIcon} style={{ height: 17, width: "auto" }} />
            </span>
            <span className={styles.askText}>Suchen …</span>
            <kbd className={styles.askKbd}>Ctrl K</kbd>
          </button>

          <LayoutGroup id="portal-nav">
            <motion.nav className={styles.nav} variants={listVariants} initial="hidden" animate="show">
              {GROUPS.map((group) => ({ ...group, items: group.items.map((it) => (it.href === "/portal/kommunikation" ? { ...it, badge: commUnread } : it)) })).map((group) => (
                <div key={group.label} className={styles.group}>
                  <span className={styles.groupLabel} aria-hidden="true">
                    <span className={styles.groupText}>{group.label}</span>
                    <span className={styles.groupLine} />
                  </span>
                  {group.items.map((item) => {
                    const active = isActive(item.href);
                    return (
                      <motion.div key={item.href} variants={itemVariants}>
                        <Link
                          href={item.href}
                          className={styles.navItem}
                          aria-current={active ? "page" : undefined}
                          aria-label={item.label}
                          onMouseEnter={showTip(item.label)}
                          onFocus={showTip(item.label)}
                          onBlur={hideTip}
                        >
                          {active && <motion.span layoutId="nav-pill" className={styles.navPill} transition={{ type: "spring", stiffness: 420, damping: 36 }} />}
                          <span className={styles.navIconWrap}>
                            <PortalIcon name={item.icon} className={styles.navIcon} />
                            {item.badge > 0 && (
                              <motion.span className={styles.badgeDot} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 18, delay: 0.4 }}>
                                {item.badge}
                              </motion.span>
                            )}
                          </span>
                          <span className={styles.navLabel}>{item.label}</span>
                          {item.badge > 0 && (
                            <motion.span className={styles.badge} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 18, delay: 0.4 }}>
                              {item.badge}
                            </motion.span>
                          )}
                        </Link>
                      </motion.div>
                    );
                  })}
                </div>
              ))}
            </motion.nav>
          </LayoutGroup>

          <div className={styles.sidebarBottom}>
            <Link
              href={settingsHref}
              className={styles.navItem}
              aria-current={isActive(settingsHref) ? "page" : undefined}
              aria-label={settings.label}
              onMouseEnter={showTip(settings.label)}
              onFocus={showTip(settings.label)}
              onBlur={hideTip}
            >
              {isActive(settingsHref) && <span className={styles.navPill} />}
              <span className={styles.navIconWrap}>
                <PortalIcon name={settings.icon} className={styles.navIcon} />
              </span>
              <span className={styles.navLabel}>{settings.label}</span>
            </Link>

            <div className={styles.userWrap}>
              <AnimatePresence>
                {menu && (
                  <motion.div
                    className={styles.menu}
                    role="menu"
                    initial={{ opacity: 0, y: 8, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.98 }}
                    transition={{ duration: 0.16 }}
                  >
                    <Link href="/" className={styles.menuItem} role="menuitem">
                      <PortalIcon name="globe" className={styles.menuIcon} />
                      Zur Website
                    </Link>
                    <button type="button" className={styles.menuItem} role="menuitem" onClick={logout}>
                      <PortalIcon name="logout" className={styles.menuIcon} />
                      Abmelden
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
              <button
                type="button"
                className={styles.user}
                onClick={() => setMenu((v) => !v)}
                onMouseEnter={showTip(name || email)}
                onMouseLeave={hideTip}
                aria-expanded={menu}
                aria-haspopup="menu"
              >
                <span className={styles.avatar} aria-hidden="true">
                  {initials}
                </span>
                <span className={styles.userText}>
                  <span className={styles.userName}>{name || email}</span>
                  <span className={styles.userRole}>{roleLabel}</span>
                </span>
                <PortalIcon name="chevron" className={styles.userChevron} />
              </button>
            </div>
          </div>
        </aside>

        {open && <button type="button" className={styles.scrim} aria-label="Menü schliessen" onClick={() => setOpen(false)} />}

        <AnimatePresence>
          {tip && tip.label && (
            <div className={styles.tipPos} style={{ left: tip.x, top: tip.y }} aria-hidden="true">
              <motion.div
                className={styles.tip}
                initial={{ opacity: 0, x: -8, scale: 0.94 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: -4, scale: 0.97 }}
                transition={{ type: "spring", stiffness: 520, damping: 32 }}
              >
                {tip.label}
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        <div className={styles.topActions}>
          <button type="button" className={styles.roundBtn} onClick={() => setPalette(true)} aria-label="Suchen (Strg+K)">
            <PortalIcon name="search" className={styles.roundIcon} />
          </button>
          <div className={styles.bellWrap}>
            <button type="button" className={styles.roundBtn} onClick={() => setBell((v) => !v)} aria-label="Hinweise" aria-expanded={bell}>
              <PortalIcon name="bell" className={styles.roundIcon} />
              <span className={styles.bellDot} aria-hidden="true" />
            </button>
            <AnimatePresence>
              {bell && (
                <motion.div
                  className={styles.bellPanel}
                  initial={{ opacity: 0, y: -8, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.98 }}
                  transition={{ duration: 0.18 }}
                >
                  <div className={styles.bellHead}>
                    <span>Hinweise</span>
                    <span className={styles.sample}>Beispieldaten</span>
                  </div>
                  <ul className={styles.bellList}>
                    {NOTICES.map((n) => (
                      <li key={n.id}>
                        <span className={styles.bellTitle}>{n.title}</span>
                        <span className={styles.bellText}>{n.text}</span>
                      </li>
                    ))}
                  </ul>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <span className={styles.dateChip}>{today || " "}</span>
        </div>

        <main className={styles.main} data-snap={snap || undefined}>
          {children}
        </main>

        <CommNotifier />
        <CommandPalette open={palette} onClose={() => setPalette(false)} />
      </div>
    </MotionConfig>
  );
}
