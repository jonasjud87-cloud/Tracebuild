import { Card } from "./CardFrame";
import StatusPill from "@/components/ui/StatusPill";

type Status = "online" | "degraded" | "offline" | "unknown";

export interface StatusService {
  name: string;
  key: string;
  status: Status;
  latencyMs?: number;
  note?: string;
}

export interface SystemStatusData {
  services: StatusService[];
  checkedAt?: string | null;
}

const CFG: Record<Status, { label: string; text: string; pill: string }> = {
  online: { label: "Online", text: "text-[#007a3d]", pill: "bg-[#00a651] text-[#171815]" },
  degraded: { label: "Verlangsamt", text: "text-[#b34700]", pill: "bg-[#ff9500] text-[#171815]" },
  offline: { label: "Offline", text: "text-[#d90000]", pill: "bg-[#d90000] text-[#ffffff]" },
  unknown: { label: "Unbekannt", text: "text-[var(--tba-text-2,#46464a)]", pill: "bg-[rgba(23,24,21,.05)] text-[#46464a]" },
};

function Icon({ status }: { status: Status }) {
  const p = { width: 16, height: 16, viewBox: "0 0 16 16", fill: "none", "aria-hidden": true, className: `shrink-0 ${CFG[status].text}` } as const;
  const s = { stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" } as const;
  if (status === "online") return <svg {...p}><path d="M3 8.5 6.5 12 13 4.5" {...s} /></svg>;
  if (status === "degraded") return <svg {...p}><circle cx="8" cy="8" r="6" {...s} /><path d="M8 4.5V8l2.2 1.4" {...s} /></svg>;
  if (status === "offline") return <svg {...p}><path d="M4 4l8 8M12 4l-8 8" {...s} /></svg>;
  return <svg {...p}><circle cx="8" cy="8" r="6" {...s} /><path d="M6.4 6.3A1.7 1.7 0 0 1 8 5.2c.95 0 1.7.65 1.7 1.5 0 1.1-1.7 1.3-1.7 2.4M8 11.2v.1" {...s} /></svg>;
}

function overall(services: StatusService[]): { label: string; cls: string; status: Status } {
  if (services.some(s => s.status === "offline")) return { label: "Störung", cls: "bg-[#d90000] text-[#ffffff]", status: "offline" };
  if (services.some(s => s.status !== "online")) return { label: "Eingeschränkt", cls: "bg-[#ff9500] text-[#171815]", status: "degraded" };
  return { label: "Alle Systeme aktiv", cls: "bg-[#00a651] text-[#171815]", status: "online" };
}

function formatLatency(ms: number) {
  return ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${ms} ms`;
}

function checkedTime(iso?: string | null) {
  if (!iso) return null;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return null;
  return d.toLocaleTimeString("de-CH", { timeZone: "Europe/Zurich", hour: "2-digit", minute: "2-digit" });
}

export default function SystemStatusCard({ data, className = "" }: { data: SystemStatusData; className?: string }) {
  const services = Array.isArray(data.services) ? data.services : [];
  const badge = overall(services);
  const time = checkedTime(data.checkedAt);

  return (
    <Card
      title="Systemstatus"
      variant="flat"
      className={className}
      action={
        services.length > 0 ? (
          <StatusPill tone={badge.status === "online" ? "ok" : badge.status === "degraded" ? "warn" : "error"} label={badge.label} mode="wide" />
        ) : undefined
      }
    >
      {services.length === 0 ? (
        <p className="text-sm text-[var(--tba-text-2,#46464a)]">Keine Dienste gemeldet.</p>
      ) : (
        <ul className="divide-y divide-[rgba(23,24,21,.08)]">
          {services.map(s => {
            const st: Status = CFG[s.status] ? s.status : "unknown";
            const c = CFG[st];
            return (
              <li key={s.key} className="tba-row flex items-center gap-3 py-3">
                <Icon status={st} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-[var(--tba-text,#171815)]">{s.name}</p>
                  {st !== "online" && s.note && <p className="truncate text-[13px] text-[var(--tba-text-2,#46464a)]">{s.note}</p>}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {typeof s.latencyMs === "number" && (
                    <span className="hidden text-sm tabular-nums text-[var(--tba-text-2,#46464a)] sm:inline">{formatLatency(s.latencyMs)}</span>
                  )}
                  {st === "online" || st === "degraded" || st === "offline" ? <StatusPill tone={st === "online" ? "ok" : st === "degraded" ? "warn" : "error"} label={c.label} /> : <span className={`rounded-full px-2.5 py-0.5 text-[13px] font-medium ${c.pill}`}>{c.label}</span>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {time && <p className="mt-2 text-[13px] text-[var(--tba-text-2,#46464a)]">Zuletzt geprüft: {time}</p>}
    </Card>
  );
}
