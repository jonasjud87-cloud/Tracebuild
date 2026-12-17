"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState, type MouseEvent } from "react";
import { AREAS, OVERVIEW, OVERVIEW_ICON, splitHref, type NavArea } from "./nav";

function Icon({ d }: { d: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

export default function SidebarNav({ onNavigate }: { onNavigate: () => void }) {
  const pathname = usePathname() ?? "";
  const view = useSearchParams()?.get("view") ?? null;
  const [hash, setHash] = useState("");
  const [alerts, setAlerts] = useState(0);

  // Die Seiten wechseln Reiter teils ohne "hashchange", darum auch nach Klicks und Tasten nachlesen.
  useEffect(() => {
    const read = () => setTimeout(() => setHash(window.location.hash), 0);
    read();
    window.addEventListener("hashchange", read);
    document.addEventListener("click", read);
    document.addEventListener("keyup", read);
    return () => {
      window.removeEventListener("hashchange", read);
      document.removeEventListener("click", read);
      document.removeEventListener("keyup", read);
    };
  }, [pathname, view]);

  useEffect(() => {
    fetch("/api/v1/admin/alerts", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => setAlerts(Array.isArray(j?.data?.alerts) ? j.data.alerts.length : 0))
      .catch(() => {});
  }, [pathname]);

  const onPage = (area: NavArea) => area.items.some((i) => splitHref(i.href).path === pathname);
  const current = AREAS.find(onPage)?.label ?? null;
  const [open, setOpen] = useState<string | null>(current);
  useEffect(() => setOpen(current), [current]);

  function isActive(area: NavArea, href: string) {
    const t = splitHref(href);
    if (t.path !== pathname) return false;
    if (t.view) return (view ?? "Betrieb") === t.view;
    if (!t.hash) return true;
    const samePage = area.items.filter((i) => splitHref(i.href).path === pathname);
    const known = samePage.some((i) => splitHref(i.href).hash === hash);
    return known ? t.hash === hash : samePage[0].href === href;
  }

  // Gleiche Seite: nur den Reiter wechseln, die Seite hört auf "hashchange".
  function go(e: MouseEvent, href: string) {
    const t = splitHref(href);
    if (t.hash && t.path === pathname) {
      e.preventDefault();
      if (window.location.hash === t.hash) window.dispatchEvent(new HashChangeEvent("hashchange"));
      else window.location.hash = t.hash;
    }
    onNavigate();
  }

  return (
    <nav aria-label="Admin-Navigation" className="space-y-1">
      <Link href={OVERVIEW.href} onClick={onNavigate} aria-current={pathname === "/admin" ? "page" : undefined}
        className={`tba-nav-link flex items-center gap-3 rounded-2xl px-4 py-2.5 text-[15px] font-semibold ${pathname === "/admin" ? "tba-nav-active" : ""}`}>
        <Icon d={OVERVIEW_ICON} />
        {OVERVIEW.label}
      </Link>
      {AREAS.map((area) => {
        const expanded = open === area.label;
        return (
          <div key={area.label}>
            <button type="button" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : area.label)}
              className={`tba-nav-area flex w-full items-center gap-3 rounded-2xl px-4 py-2.5 text-left text-[15px] font-semibold ${current === area.label ? "tba-nav-area--current" : ""}`}>
              <Icon d={area.icon} />
              <span className="flex-1 truncate">{area.label}</span>
              {area.label === "Kommunikation" && !expanded && alerts > 0 && <span className="tba-badge">{alerts}</span>}
              <svg className="tba-chevron" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><path d="M4 2.5L8 6l-4 3.5" /></svg>
            </button>
            <div className={`tba-sub ${expanded ? "tba-sub--open" : ""}`}>
              <ul>
                {area.items.map((item) => {
                  const active = isActive(area, item.href);
                  return (
                    <li key={item.href}>
                      <Link href={item.href} onClick={(e) => go(e, item.href)} tabIndex={expanded ? undefined : -1} aria-current={active ? "page" : undefined}
                        className={`tba-sub-link ${active ? "tba-sub-link--active" : ""}`}>
                        <span className="flex items-center justify-between gap-2">
                          {item.label}
                          {item.href === "/admin/alerts#offen" && alerts > 0 && <span className="tba-badge">{alerts}</span>}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        );
      })}
    </nav>
  );
}
