"use client";

import { actionLabel } from "./types";
import type { AuditItem } from "./types";

function day(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("de-CH", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

function clock(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("de-CH", { hour: "2-digit", minute: "2-digit" });
}

/** Farbe nach Art der Aktion: entfernend rot, anlegend grün, sonst neutral. */
function tone(action: string): string {
  if (/delete|remove|^block$/.test(action)) return "bg-[#d90000] text-[#ffffff]";
  if (/create|upload|invite|_add$|^unblock$/.test(action)) return "bg-[#00a651] text-[#171815]";
  return "bg-[#f4efe6] text-[#46464a]";
}

const COLS = "min-[1000px]:grid-cols-[56px_220px_minmax(0,1fr)_minmax(0,1fr)_minmax(0,.8fr)_20px]";

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[13px] text-[#5f5f64]">{label}</dt>
      <dd className="text-sm font-medium text-[#171815]" style={{ overflowWrap: "anywhere" }}>{value}</dd>
    </div>
  );
}

export default function AuditTable({ items }: { items: AuditItem[] }) {
  const days: { label: string; items: AuditItem[] }[] = [];
  for (const it of items) {
    const label = day(it.createdAt);
    const last = days[days.length - 1];
    if (last && last.label === label) last.items.push(it);
    else days.push({ label, items: [it] });
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-[rgba(23,24,21,0.10)] bg-white" style={{ boxShadow: "0 10px 30px rgba(23,24,21,0.10)" }}>
      <div aria-hidden="true" className={`hidden gap-x-4 bg-[#171815] px-5 py-3 text-[13px] font-semibold uppercase tracking-wider text-[#f4efe6] min-[1000px]:grid ${COLS}`}>
        <span>Zeit</span><span>Aktion</span><span>Akteur</span><span>Ziel</span><span>Organisation</span><span />
      </div>
      {days.map(group => (
        <section key={group.label} aria-label={group.label} className="bg-white">
          <h2 className="bg-[#ccc3b3] px-5 py-3 text-[15px] font-bold text-[#171815]">
            {group.label} <span className="ml-3 font-medium tabular-nums text-[#46464a]">{group.items.length}</span>
          </h2>
          <ul className="divide-y divide-[rgba(23,24,21,0.11)]">
            {group.items.map(it => {
              const org = it.orgId ? it.orgName ?? "Unbekannt" : "Plattform";
              const meta = Object.entries(it.meta ?? {});
              return (
                <li key={it.id}>
                  <details className="group">
                    <summary className={`grid cursor-pointer list-none grid-cols-[56px_minmax(0,1fr)] items-center gap-x-4 gap-y-1 px-5 py-3 text-sm hover:bg-[#f4efe6] focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#171815] [&::-webkit-details-marker]:hidden ${COLS}`}>
                      <span className="font-semibold tabular-nums text-[#171815]">{clock(it.createdAt)}</span>
                      <span><span className={`inline-block rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${tone(it.action)}`}>{actionLabel(it.action, it.meta)}</span></span>
                      <span className="col-start-2 truncate text-[#171815] min-[1000px]:col-start-auto" title={it.actorEmail}>{it.actorEmail}</span>
                      <span className="col-start-2 truncate text-[#46464a] min-[1000px]:col-start-auto" title={it.targetEmail ?? undefined}>{it.targetEmail ?? <span className="max-[999px]:hidden">ohne Ziel</span>}</span>
                      <span className="col-start-2 truncate text-[#46464a] min-[1000px]:col-start-auto">{org}</span>
                      <span aria-hidden="true" className="hidden text-[#5f5f64] transition-transform group-open:rotate-90 min-[1000px]:block">›</span>
                    </summary>
                    <dl className="grid gap-4 bg-[#f4efe6] px-5 py-4 sm:grid-cols-2 min-[1000px]:grid-cols-4">
                      <Fact label="Zeitpunkt" value={new Date(it.createdAt).toLocaleString("de-CH")} />
                      <Fact label="Aktionscode" value={it.action} />
                      <Fact label="Ziel-ID" value={it.targetId ?? "keine"} />
                      <Fact label="Akteur-ID" value={it.actorId ?? "unbekannt"} />
                      {meta.map(([k, v]) => <Fact key={k} label={k} value={typeof v === "string" ? v : JSON.stringify(v)} />)}
                    </dl>
                  </details>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
