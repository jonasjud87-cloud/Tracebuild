"use client";

import type { Activity, ActivityType } from "./types";

type ActivityCfg = { label: string; dot: string; text: string; bg: string };

const cfg: Record<ActivityType, ActivityCfg> = {
  org_created:        { label: "Organisation erstellt",  dot: "bg-[#00a651]",  text: "text-[#007a3d]",  bg: "bg-[#007a3d]/10"  },
  org_opened:         { label: "Organisation geöffnet",  dot: "bg-[#ccc3b3]",   text: "text-[#5f5f64]",   bg: "bg-[#ccc3b3]/10"      },
  org_edited:         { label: "Bearbeitet",             dot: "bg-[#ccc3b3]",    text: "text-[#5f5f64]",    bg: "bg-[#ccc3b3]/15"    },
  org_closed:         { label: "Geschlossen",            dot: "bg-[#5f5f64]",    text: "text-[var(--tba-text-2,#46464a)]",    bg: "bg-[rgba(23,24,21,.06)]" },
  org_archived:       { label: "Archiviert",             dot: "bg-[#46464a]",    text: "text-[#5f5f64]",    bg: "bg-[rgba(23,24,21,.06)]" },
  org_paused:         { label: "Pausiert",               dot: "bg-[#ff9500]",    text: "text-[#b34700]",    bg: "bg-[#ff9500]/10"    },
  user_invited:       { label: "Benutzer eingeladen",    dot: "bg-[#ccc3b3]",    text: "text-[#5f5f64]",    bg: "bg-[#ccc3b3]/10"   },
  project_created:    { label: "Projekt erstellt",       dot: "bg-[#ccc3b3]",    text: "text-[#5f5f64]",    bg: "bg-[#ccc3b3]/10"      },
  plan_uploaded:      { label: "Plan hochgeladen",       dot: "bg-[#ccc3b3]",    text: "text-[#5f5f64]",    bg: "bg-[#ccc3b3]/10"   },
  analyse_started:    { label: "Analyse gestartet",      dot: "bg-[#ff9500]",    text: "text-[#b34700]",    bg: "bg-[#ff9500]/10"   },
  analyse_completed:  { label: "Analyse abgeschlossen",  dot: "bg-[#00a651]",  text: "text-[#007a3d]",  bg: "bg-[#007a3d]/10"  },
  report_created:     { label: "Bericht erstellt",       dot: "bg-[#00a651]",    text: "text-[#007a3d]",    bg: "bg-[#007a3d]/10"     },
  cost_limit_reached: { label: "Kostenlimit erreicht",   dot: "bg-[#d90000]",      text: "text-[#d90000]",      bg: "bg-[#d90000]/10"      },
  plan_changed:       { label: "Tarif geändert",         dot: "bg-[#ff9500]",    text: "text-[#b34700]",    bg: "bg-[#ff9500]/10"    },
};

function relTime(iso: string): string {
  const m = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
  if (m < 1)  return "Gerade eben";
  if (m < 60) return `vor ${m} Min.`;
  const h = Math.floor(m / 60);
  if (h < 24) return `vor ${h} Std.`;
  const d = Math.floor(h / 24);
  return d === 1 ? "Gestern" : `vor ${d} Tagen`;
}

interface Props { activities: Activity[] }

export default function ActivityFeed({ activities }: Props) {
  const TH = "px-5 py-3 text-left text-[13px] font-semibold uppercase tracking-wider text-[#f4efe6]";
  return (
    <div
      className="tba-glass tba-glass--flat rounded-2xl overflow-hidden border border-[rgba(23,24,21,0.10)]"
      style={{ background: "#ffffff", boxShadow: "0 10px 30px rgba(23,24,21,0.10)" }}
    >
      {activities.length === 0 ? (
        <div className="px-5 py-10 text-center">
          <p className="text-sm text-[var(--tba-text-2,#46464a)]">Noch keine Aktivitäten</p>
          <p className="text-sm text-[#5f5f64] mt-1">Erstellen oder öffnen Sie eine Organisation</p>
        </div>
      ) : (
        <div className="max-h-[560px] overflow-y-auto scrollbar-light">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#171815]">
                <th scope="col" className={TH}>Organisation</th>
                <th scope="col" className={TH}>Aktivität</th>
                <th scope="col" className={`${TH} hidden md:table-cell`}>Details</th>
                <th scope="col" className={`${TH} text-right`}>Zeit</th>
              </tr>
            </thead>
            <tbody>
              <tr className="bg-[#ccc3b3]">
                <th scope="colgroup" colSpan={4} className="px-5 py-3 text-left text-[15px] font-bold text-[#171815]">
                  Letzte Aktivitäten
                  <span className="ml-3 text-[15px] font-medium text-[#46464a] tabular-nums">{activities.length}</span>
                </th>
              </tr>
              {activities.map(a => {
                const c = cfg[a.type];
                return (
                  <tr key={a.id} className="border-b border-[rgba(23,24,21,0.11)] last:border-0 transition-colors hover:bg-[#f4efe6]">
                    <th scope="row" className="px-5 py-3.5 text-left text-sm font-semibold text-[#171815] max-w-[220px] truncate">{a.orgName}</th>
                    <td className={`px-5 py-3.5 text-sm font-medium whitespace-nowrap ${c.text}`}>{c.label}</td>
                    <td className="hidden md:table-cell px-5 py-3.5 text-sm text-[#5f5f64] max-w-[320px] truncate">
                      {a.user}{a.user && a.meta ? " · " : ""}{a.meta}
                    </td>
                    <td className="px-5 py-3.5 text-right text-sm text-[#5f5f64] tabular-nums whitespace-nowrap">{relTime(a.timestamp)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
