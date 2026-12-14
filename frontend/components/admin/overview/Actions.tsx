"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Card, CardSkeleton } from "./CardFrame";

type Alert = { id: string; severity: "critical" | "warning" | "info"; title: string; message: string; orgName: string | null; href: string };

const DOT = { critical: "#d90000", warning: "#ff9500", info: "#cbbfae" };

const QUICK = [
  { label: "Nutzer einladen", href: "/admin/manage?view=Support", d: "M10 11a4 4 0 100-8 4 4 0 000 8zM3 20c0-4 3-6 7-6M18 13v8M14 17h8" },
  { label: "Organisation anlegen", href: "/admin/manage?view=Betrieb", d: "M4 21V5l8-2v18M12 9h8v12M2 21h20M8 8v.01M8 12v.01M8 16v.01" },
  { label: "Ankündigung erstellen", href: "/admin/announcements", d: "M4 10v4h3l7 4V6L7 10H4zM17.5 9.5a3.5 3.5 0 010 5" },
  { label: "Norm hochladen", href: "/admin/norms#bibliothek", d: "M12 15V4M7.5 8.5L12 4l4.5 4.5M5 15v5h14v-5" },
  { label: "Quellen prüfen", href: "/admin/norms#norm-watch", d: "M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4" },
  { label: "Dienste ansehen", href: "/admin/tools", d: "M3 12h4l2.5-6 4 12 2.5-6H21" },
];

export default function Actions() {
  const [alerts, setAlerts] = useState<Alert[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    fetch("/api/v1/admin/alerts", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((j) => (Array.isArray(j?.data?.alerts) ? setAlerts(j.data.alerts) : Promise.reject()))
      .catch(() => setFailed(true));
  }, []);

  return (
    <div className="grid grid-cols-1 items-stretch gap-4 min-[1101px]:grid-cols-3">
      <div className="min-w-0 min-[1101px]:col-span-2">
        <Card title="Handlungsbedarf" action={<Link href="/admin/alerts" className="text-sm font-semibold underline underline-offset-4">Alle Meldungen</Link>}>
          {failed ? (
            <p className="text-sm text-[#d90000]">Meldungen konnten nicht geladen werden.</p>
          ) : !alerts ? (
            <CardSkeleton rows={3} />
          ) : alerts.length === 0 ? (
            <p className="py-6 text-center text-[15px] text-[#46464a]">Alles erledigt. Keine offenen Meldungen.</p>
          ) : (
            <ul className="tba-stagger space-y-2">
              {alerts.slice(0, 4).map((a) => (
                <li key={a.id} className="tba-rise">
                  <Link href={a.href} className="tba-task">
                    <span className={`tba-task__dot ${a.severity === "critical" ? "tba-task__dot--pulse" : ""}`} style={{ background: DOT[a.severity] }} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{a.title}</span>
                      <span className="block truncate text-[13px] text-[#46464a]">{a.message}</span>
                    </span>
                    <span className="tba-task__go">Öffnen</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      <Card title="Schnellaktionen">
        <div className="grid grid-cols-2 gap-2">
          {QUICK.map((q) => (
            <Link key={q.label} href={q.href} className="tba-quick">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={q.d} /></svg>
              {q.label}
            </Link>
          ))}
        </div>
      </Card>
    </div>
  );
}
