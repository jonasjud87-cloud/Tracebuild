"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import PageHeader from "@/components/admin/shell/PageHeader";
import StatusPill from "@/components/ui/StatusPill";

type Severity = "critical" | "warning" | "info";
type View = "open" | "archived";
type Action = "archive" | "delete" | "restore";

interface AlertItem {
  id: string;
  severity: Severity;
  title: string;
  message: string;
  orgName: string | null;
  href: string;
  createdAt: string;
}

interface Payload {
  alerts: AlertItem[];
  archived: AlertItem[];
}

const SEVERITIES: Severity[] = ["critical", "warning", "info"];
const SEVERITY_LABEL: Record<Severity, string> = { critical: "Kritisch", warning: "Warnung", info: "Info" };
const SEVERITY_CHIP: Record<Severity, string> = {
  critical: "bg-[#d90000] text-[#ffffff]",
  warning: "bg-[#ff9500] text-[#171815]",
  info: "bg-[#f4efe6] text-[#46464a]",
};

const CARD = "rounded-2xl border border-[rgba(23,24,21,0.10)] bg-white shadow-[0_10px_30px_rgba(23,24,21,0.10)]";
const BTN = "rounded-lg border border-[rgba(23,24,21,.2)] px-3 py-1.5 text-[13px] font-semibold text-[#171815] transition-colors hover:border-[#171815] hover:bg-[#171815] hover:text-white disabled:pointer-events-none disabled:opacity-35";
const DANGER = "rounded-lg border border-[rgba(217,0,0,.35)] px-3 py-1.5 text-[13px] font-semibold text-[#d90000] transition-colors hover:bg-[#ffdcd9] disabled:pointer-events-none disabled:opacity-35";

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "";
  return d.toLocaleString("de-CH", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function parse(json: unknown): Payload | null {
  const root = json as { data?: Partial<Payload> | null } | null;
  const d = root?.data;
  if (!d || !Array.isArray(d.alerts) || !Array.isArray(d.archived)) return null;
  return { alerts: d.alerts, archived: d.archived };
}

export default function AlertsView() {
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<View>("open");
  const [severity, setSeverity] = useState<Severity | "all">("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/admin/alerts", { cache: "no-store" });
      const parsed = res.ok ? parse(await res.json()) : null;
      if (!parsed) throw new Error("bad");
      setData(parsed);
      setError(null);
    } catch {
      setError("Meldungen konnten nicht geladen werden.");
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const sync = () => {
      if (window.location.hash !== "#archiv" && window.location.hash !== "#offen") return;
      setView(window.location.hash === "#archiv" ? "archived" : "open");
      setSelected(new Set());
      setNotice(null);
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  const list = useMemo(() => {
    const source = view === "open" ? data?.alerts ?? [] : data?.archived ?? [];
    return source.filter(a => severity === "all" || a.severity === severity);
  }, [data, view, severity]);

  const visibleSelected = list.filter(a => selected.has(a.id));
  const allSelected = list.length > 0 && visibleSelected.length === list.length;

  function toggle(id: string) {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    setSelected(allSelected ? new Set() : new Set(list.map(a => a.id)));
  }

  async function run(action: Action, ids: string[]) {
    if (!ids.length || busy) return;
    if (action === "delete") {
      const text = ids.length === 1 ? "Diese Meldung löschen?" : `${ids.length} Meldungen löschen?`;
      if (!window.confirm(`${text} Sie erscheint erst wieder, wenn sich ihr Inhalt oder ihre Dringlichkeit ändert.`)) return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/v1/admin/alerts/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids, action }),
      });
      const json = (await res.json().catch(() => null)) as { error?: string | null } | null;
      if (!res.ok) throw new Error(json?.error ?? "Aktion fehlgeschlagen");
      setSelected(new Set());
      await load();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Aktion fehlgeschlagen");
    } finally {
      setBusy(false);
    }
  }

  const source = view === "open" ? data?.alerts ?? [] : data?.archived ?? [];
  const selectedIds = visibleSelected.map(a => a.id);

  return (
    <div className="space-y-4">
      <PageHeader
        photo="haus1"
        eyebrow="Kommunikation"
        title={view === "open" ? "Offene Meldungen" : "Archivierte Meldungen"}
        subtitle={view === "open" ? "Alles, was die Glocke gerade anzeigt." : "Ausgeblendete Meldungen. Sie lassen sich wiederherstellen."}
      />

      <div className={`${CARD} flex flex-wrap items-center justify-between gap-3 p-3`}>
        <div role="group" aria-label="Nach Dringlichkeit filtern" className="flex flex-wrap gap-1 rounded-xl bg-[#f4efe6] p-1">
          {(["all", ...SEVERITIES] as const).map(s => (
            <button
              key={s}
              type="button"
              aria-pressed={severity === s}
              onClick={() => setSeverity(s)}
              className={`rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-colors ${severity === s ? "bg-[#171815] text-white" : "text-[#46464a] hover:bg-white"}`}
            >
              {s === "all" ? "Alle" : SEVERITY_LABEL[s]}
              <span className="ml-1.5 tabular-nums opacity-70">{s === "all" ? source.length : source.filter(a => a.severity === s).length}</span>
            </button>
          ))}
        </div>
        {list.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <label className="mr-1 flex items-center gap-2 text-sm text-[#171815]">
              <input type="checkbox" className="h-4 w-4 accent-[#171815]" checked={allSelected} onChange={toggleAll} />
              {selectedIds.length ? `${selectedIds.length} ausgewählt` : "Alle auswählen"}
            </label>
            {selectedIds.length > 0 && (
              <>
                <button type="button" className={BTN} disabled={busy} onClick={() => run(view === "open" ? "archive" : "restore", selectedIds)}>
                  {view === "open" ? "Archivieren" : "Wiederherstellen"}
                </button>
                <button type="button" className={DANGER} disabled={busy} onClick={() => run("delete", selectedIds)}>Löschen</button>
              </>
            )}
          </div>
        )}
      </div>

      {notice && <p role="alert" className="px-1 text-sm text-[#d90000]">{notice}</p>}
      {error && <p role="alert" className="px-1 text-sm text-[#d90000]">{error}</p>}
      {!data && !error && <p className="px-1 text-sm text-[#46464a]">Wird geladen…</p>}
      {data && list.length === 0 && (
        <div className={`${CARD} overflow-hidden`}>
          <div className="flex items-center justify-between bg-[#171815] px-5 py-3 text-[13px] font-semibold uppercase tracking-wider text-[#f4efe6]">
            <span>Meldung</span>
            <span>Aktionen</span>
          </div>
          <p className="p-10 text-center text-sm text-[#46464a]">
            {source.length > 0 ? "Keine Meldung mit dieser Dringlichkeit." : view === "open" ? "Keine offenen Meldungen." : "Das Archiv ist leer."}
          </p>
        </div>
      )}

      {list.length > 0 && (
        <div className={`${CARD} overflow-hidden`}>
        <div className="flex items-center justify-between bg-[#171815] px-5 py-3 text-[13px] font-semibold uppercase tracking-wider text-[#f4efe6]">
          <span>Meldung</span>
          <span>Aktionen</span>
        </div>
        <ul className="divide-y divide-[rgba(23,24,21,.11)]">
          {list.map(a => (
            <li key={a.id} className={`grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-4 gap-y-3 px-5 py-4 min-[1100px]:grid-cols-[auto_minmax(0,1fr)_auto] min-[1100px]:items-center ${selected.has(a.id) ? "bg-[#f4efe6]" : ""}`}>
              <input type="checkbox" className="mt-1 h-4 w-4 accent-[#171815] min-[1100px]:mt-0" checked={selected.has(a.id)} onChange={() => toggle(a.id)} aria-label={`${a.title} auswählen`} />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="mr-1 text-[15px] font-bold text-[#171815]">{a.title}</p>
                  {a.severity === "info" ? <span className={`rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${SEVERITY_CHIP[a.severity]}`}>{SEVERITY_LABEL[a.severity]}</span> : <StatusPill tone={a.severity === "critical" ? "error" : "warn"} label={SEVERITY_LABEL[a.severity]} />}
                </div>
                <p className="mt-1 text-sm text-[#46464a]" style={{ overflowWrap: "anywhere" }}>{a.message}</p>
                <dl className="mt-1.5 flex flex-wrap gap-x-6 gap-y-1 text-[13px]">
                  {a.orgName && (
                    <div className="flex gap-1.5"><dt className="text-[#5f5f64]">Organisation</dt><dd className="font-medium text-[#171815]">{a.orgName}</dd></div>
                  )}
                  <div className="flex gap-1.5"><dt className="text-[#5f5f64]">Seit</dt><dd className="font-medium tabular-nums text-[#171815]">{formatDate(a.createdAt)}</dd></div>
                </dl>
              </div>
              <div className="col-start-2 flex flex-wrap gap-1.5 min-[1100px]:col-start-auto">
                <Link href={a.href} className={BTN}>Öffnen</Link>
                <button type="button" className={BTN} disabled={busy} onClick={() => run(view === "open" ? "archive" : "restore", [a.id])}>
                  {view === "open" ? "Archivieren" : "Wiederherstellen"}
                </button>
                <button type="button" className={DANGER} disabled={busy} onClick={() => run("delete", [a.id])}>Löschen</button>
              </div>
            </li>
          ))}
        </ul>
        </div>
      )}
    </div>
  );
}
