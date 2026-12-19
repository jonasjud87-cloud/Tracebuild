"use client";

import type { SystemService } from "./types";
import StatusPill from "@/components/ui/StatusPill";

interface Props {
  services: SystemService[];
  checkedAt?: string | null;
  loading?: boolean;
  onRefresh?: () => void;
}

const statusCfg = {
  online:   { dot: "bg-[#00a651]",  label: "Online",             text: "text-[#007a3d]" },
  degraded: { dot: "bg-[#ff9500]",    label: "Beeinträchtigt",     text: "text-[#b34700]"   },
  offline:  { dot: "bg-[#d90000]",      label: "Offline",            text: "text-[#d90000]"     },
  unknown:  { dot: "bg-[#5f5f64]",    label: "Nicht konfiguriert", text: "text-[#5f5f64]"   },
} as const;

function RefreshBtn({ loading, onRefresh }: { loading?: boolean; onRefresh?: () => void }) {
  if (!onRefresh) return null;
  return (
    <button
      onClick={onRefresh}
      disabled={loading}
      title="Erneut prüfen"
      className="text-[#5f5f64] hover:text-[var(--tba-text,#171815)] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
    >
      <svg width="12" height="12" viewBox="0 0 12 12" fill="none" className={loading ? "animate-spin" : ""}>
        <path d="M10.5 6A4.5 4.5 0 1 1 9.16 2.84M10.5 1.5v3h-3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}

export default function SystemStatus({ services, checkedAt, loading, onRefresh }: Props) {
  if (services.length === 0) {
    return (
      <div className="tba-glass tba-glass--flat rounded-2xl overflow-hidden border border-[rgba(23,24,21,0.10)]"
      style={{ background: "#ffffff", boxShadow: "0 10px 30px rgba(23,24,21,0.10)" }}>
        <div className="px-5 py-3 bg-[#ccc3b3] flex items-center justify-between">
          <h3 className="text-[15px] font-bold text-[#171815]">Systemstatus</h3>
          <RefreshBtn loading={loading} onRefresh={onRefresh} />
        </div>
        <div className="p-5 space-y-2">
          {loading ? (
            [1, 2, 3].map(i => <div key={i} className="h-9 bg-[rgba(23,24,21,.05)] rounded-lg animate-pulse" />)
          ) : (
            <p className="text-[13px] text-[#5f5f64]">Status konnte nicht geladen werden.</p>
          )}
        </div>
      </div>
    );
  }

  const hasOffline  = services.some(s => s.status === "offline");
  const hasDegraded = services.some(s => s.status === "degraded");
  const bannerLabel = hasOffline ? "Störung erkannt" : hasDegraded ? "Beeinträchtigt" : "Alle Systeme OK";
  const bannerCls   = hasOffline
    ? "bg-[#d90000] text-[#ffffff]"
    : hasDegraded
      ? "bg-[#ff9500] text-[#171815]"
      : "bg-[#00a651] text-[#171815]";
  return (
    <div className="tba-glass tba-glass--flat rounded-2xl overflow-hidden border border-[rgba(23,24,21,0.10)]"
      style={{ background: "#ffffff", boxShadow: "0 10px 30px rgba(23,24,21,0.10)" }}>
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-[#171815]">
            <th scope="col" className="px-5 py-3 text-left text-[13px] font-semibold uppercase tracking-wider text-[#f4efe6]">Dienst</th>
            <th scope="col" className="px-5 py-3 text-left text-[13px] font-semibold uppercase tracking-wider text-[#f4efe6] text-right">Antwortzeit</th>
            <th scope="col" className="px-5 py-3 text-left text-[13px] font-semibold uppercase tracking-wider text-[#f4efe6] text-right">Status</th>
          </tr>
        </thead>
        <tbody>
          <tr className="bg-[#ccc3b3]">
            <th scope="colgroup" colSpan={3} className="px-5 py-2.5 text-left">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[15px] font-bold text-[#171815]">Systemstatus</span>
                <span className="flex items-center gap-3">
                  <span className={`inline-flex items-center text-[13px] font-semibold px-3 py-0.5 rounded-full ${bannerCls}`}>{bannerLabel}</span>
                  <span className="text-[#171815]"><RefreshBtn loading={loading} onRefresh={onRefresh} /></span>
                </span>
              </div>
            </th>
          </tr>
          {services.map(service => {
            const cfg = statusCfg[service.status];
            return (
              <tr key={service.key} className="border-b border-[rgba(23,24,21,0.11)] transition-colors hover:bg-[#f4efe6]">
                <th scope="row" className="px-5 py-3 text-left font-medium text-[#171815]">
                  <span className="block truncate">{service.name}</span>
                  {service.status !== "online" && service.note && (
                    <span className="block truncate text-[13px] font-normal text-[#5f5f64] mt-0.5">{service.note}</span>
                  )}
                </th>
                <td className="px-5 py-3 text-right text-[13px] tabular-nums text-[#5f5f64] whitespace-nowrap">
                  {service.latencyMs !== undefined
                    ? service.latencyMs >= 1000
                      ? `${(service.latencyMs / 1000).toFixed(1)}s`
                      : `${service.latencyMs}ms`
                    : "–"}
                </td>
                <td className="px-5 py-3 text-right whitespace-nowrap">
                  {service.status === "unknown" ? (
                    <span className={`text-[13px] font-semibold ${cfg.text}`}>{cfg.label}</span>
                  ) : (
                    <StatusPill tone={service.status === "online" ? "ok" : service.status === "degraded" ? "warn" : "error"} label={cfg.label} />
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <div className="px-5 py-3">
        <p className="text-[13px] text-[#5f5f64]">
          {loading
            ? "Wird geprüft…"
            : checkedAt
              ? `Zuletzt geprüft: ${new Date(checkedAt).toLocaleTimeString("de-CH", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`
              : "Noch nicht geprüft"}
        </p>
      </div>
    </div>
  );
}
