"use client";

import { useState } from "react";
import { REVIEW_LABEL, formatDate, rejectReasonLabel, safeExternalUrl } from "@/components/geoportal-logic";
import { AI_READ_LABEL } from "@/lib/oereb/ai-read-label";
import type { ImportFilterRules } from "@/lib/oereb/import-filter";
import { CATEGORY_INFO, categoryGroup, type CategoryCount, type DocumentCategory } from "@/lib/oereb/rejection-category";
import type { AdminDocument, CantonOverview, CantonRelease, DocumentDecision, FilterRow } from "./types";

export const STATUS: Record<string, { label: string; cls: string }> = {
  imported: { label: "Importiert", cls: "border-transparent bg-[#00a651] text-[#171815]" },
  pending: { label: "Offen", cls: "border-[rgba(23,24,21,0.15)] bg-[#ccc3b3]/30 text-[#46464a]" },
  rejected: { label: "Abgelehnt", cls: "border-[rgba(23,24,21,0.15)] bg-[#ccc3b3]/30 text-[#46464a]" },
  failed: { label: "Fehler", cls: "border-transparent bg-[#d90000] text-[#ffffff]" },
  duplicate_manual: { label: "Von Hand erfasst", cls: "border-[rgba(23,24,21,0.15)] bg-[#ccc3b3]/30 text-[#46464a]" },
  removed: { label: "Entfernt", cls: "border-[rgba(23,24,21,0.15)] bg-[#ccc3b3]/30 text-[#5f5f64]" },
  review: { label: REVIEW_LABEL, cls: "border-[rgba(23,24,21,0.15)] bg-[#ccc3b3]/30 text-[#46464a]" },
};
export const SCAN_STATUS = { label: "Scan", cls: "border-transparent bg-[#ff9500] text-[#171815]" };
export const CHECK_CLS = "border-transparent bg-[#ff9500] text-[#171815]";
export const SKIPPED_CLS = "border-[rgba(23,24,21,0.12)] bg-[#f4efe6] text-[#5f5f64]";

/** Abzeichen: bewusst ausgelassene neutral mit Kategorie, echte Ablehnungen in Warnfarbe. */
export function statusBadge(doc: AdminDocument, category: DocumentCategory): { label: string; cls: string } {
  if (doc.status === "rejected" && doc.reject_reason === "scan_or_short") return SCAN_STATUS;
  if (categoryGroup(category) === "skipped") return { label: `Ausgelassen: ${CATEGORY_INFO[category].label}`, cls: SKIPPED_CLS };
  if (doc.status === "rejected") return { label: "Abgelehnt, prüfen", cls: CHECK_CLS };
  return STATUS[doc.status] ?? { label: CATEGORY_INFO.check.label, cls: CHECK_CLS };
}

export const DECISION_BADGE: Record<DocumentDecision, string> = {
  force_import: "Admin: trotzdem importieren",
  exclude: "Admin: ausgeschlossen",
  recheck: "Admin: neu prüfen",
};

export const DECISION_DIALOG: Record<DocumentDecision, { title: string; text: string; confirm: string; tone: "danger" | "primary"; done: string }> = {
  force_import: {
    title: "Trotzdem importieren?",
    text: "Das Dokument wird trotz Ablehnung übernommen und gilt in den Analysen der betroffenen Projekte. Der Entscheid bleibt auch bei späteren Abrufen bestehen.",
    confirm: "Trotzdem importieren",
    tone: "primary",
    done: "Das Dokument wird trotzdem importiert.",
  },
  exclude: {
    title: "Dokument ausschliessen?",
    text: "Das Dokument wird nicht mehr importiert und zählt nicht in den Analysen. Der Entscheid bleibt auch bei späteren Abrufen bestehen.",
    confirm: "Ausschliessen",
    tone: "danger",
    done: "Das Dokument ist ausgeschlossen.",
  },
  recheck: {
    title: "Dokument neu prüfen?",
    text: "Das Dokument wird beim nächsten Abruf erneut gegen die Filterregeln geprüft.",
    confirm: "Neu prüfen",
    tone: "primary",
    done: "Das Dokument wird neu geprüft.",
  },
};

export const RULE_LISTS: { key: keyof ImportFilterRules; label: string }[] = [
  { key: "doc_types", label: "Importierte Dokumentarten" },
  { key: "title_positive", label: "Titel gilt als Reglement" },
  { key: "title_negative", label: "Titel führt zur Ablehnung" },
  { key: "title_reject_exact", label: "Genau diese Titel ablehnen" },
  { key: "title_not_in_force", label: "Nicht rechtskräftig" },
  { key: "title_amendment", label: "Änderungserlasse" },
  { key: "title_annex", label: "Beilagen" },
  { key: "content_reject_head", label: "Textanfang: Beschluss" },
  { key: "letter_head_terms", label: "Textanfang: Brief" },
  { key: "version_date_markers", label: "Stand-Begriffe" },
  { key: "authority_reject", label: "Abgelehnte Behörden" },
  { key: "allowed_hosts", label: "Erlaubte Quellen" },
  { key: "http_allowed_hosts", label: "Quellen mit http" },
];

export const RULE_NUMBERS: { key: keyof ImportFilterRules; label: string }[] = [
  { key: "min_text_chars", label: "Mindestens Zeichen" },
  { key: "min_article_run", label: "Mindestens Artikel in Folge" },
  { key: "min_article_run_amendment", label: "Artikel in Folge bei Änderungen" },
  { key: "max_accepted_per_municipality", label: "Höchstens Dokumente je Gemeinde" },
  { key: "max_pdf_bytes", label: "Höchstens Bytes je PDF" },
  { key: "recheck_hours", label: "Neu prüfen nach Stunden" },
  { key: "older_version_recheck_hours", label: "Ältere Fassung neu prüfen nach Stunden" },
  { key: "version_min_overlap", label: "Mindestanteil gemeinsamer Text bei Fassungen" },
  { key: "upload_similarity_min", label: "Ablösung eines Uploads ab Anteil" },
  { key: "supersede_after_days", label: "Alte Adresse abgelöst nach Tagen" },
];

export const INPUT = "rounded-lg border border-[#8c8b8e] bg-white px-3 py-2 text-sm text-[#171815] placeholder:text-[#5f5f64] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#171815]";
export const ACTION_BTN = "rounded-lg border border-[#8c8b8e] px-3 py-1.5 text-sm font-medium text-[#171815] transition-colors hover:bg-[#f4efe6] hover:text-[#171815] disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#171815]";
export const PANEL = "rounded-2xl border border-[rgba(23,24,21,0.10)] bg-white shadow-[0_10px_30px_rgba(23,24,21,0.10)]";
export const TH = "px-3 py-3 text-right text-[13px] font-semibold uppercase tracking-wider text-[#f4efe6]";
export const TH_LEFT = "px-3 py-3 text-left text-[13px] font-semibold uppercase tracking-wider text-[#f4efe6]";
export const TD = "px-3 py-2 text-right tabular-nums";

export function releaseText(release: CantonRelease): string {
  const source = release.source === "canton" ? "Kantonszeile" : release.source === "default" ? "Zeile default" : "Standard im Code";
  return `${release.released ? "Freigegeben" : "Gestoppt"} (${source})`;
}

export function ownRulesText(own: CantonOverview["own_rules"]): string {
  return own === "active" ? "aktiv" : own === "inactive" ? "inaktiv" : "keine";
}

export function CantonTable({ cantons, selected, onSelect }: { cantons: CantonOverview[]; selected: string; onSelect: (canton: string) => void }) {
  const [showAll, setShowAll] = useState(false);
  const active = cantons.filter((c) => c.total > 0 || c.release.released);
  const visible = showAll || active.length === 0 ? cantons : active;
  const hidden = cantons.length - visible.length;
  return (
    <section aria-label="Kantone" className={`${PANEL} overflow-x-auto tba-scroll-x`}>
      <table className="w-full text-sm text-[#46464a]">
        <thead>
          <tr className="bg-[#171815]">
            <th scope="col" className={`${TH_LEFT} pl-5`}>Kanton</th>
            <th scope="col" className={`${TH_LEFT}`}>Freigabe</th>
            <th scope="col" className={`${TH_LEFT} hidden xl:table-cell`}>Eigene Regeln</th>
            <th scope="col" className={TH}>Dokumente</th>
            <th scope="col" className={TH}>Importiert</th>
            <th scope="col" className={`${TH} hidden 2xl:table-cell`}>Abgelehnt</th>
            <th scope="col" className={`${TH} hidden 2xl:table-cell`}>Scans</th>
            <th scope="col" className={TH}>Fehler</th>
            <th scope="col" className={TH}>Offen</th>
            <th scope="col" className={`${TH} hidden xl:table-cell`}>Zur Prüfung</th>
          </tr>
        </thead>
        <tbody>
          {visible.map((c) => (
            <tr key={c.canton} className={`tba-row transition-colors border-b border-[rgba(23,24,21,0.11)] last:border-0 ${c.canton === selected ? "tba-row--selected" : ""}`}>
              <th scope="row" className="px-3 py-1 text-left font-normal">
                <button
                  type="button"
                  aria-pressed={c.canton === selected}
                  onClick={() => onSelect(c.canton)}
                  className="min-h-[28px] min-w-[44px] rounded-md px-2 text-left font-semibold text-[#5f5f64] hover:text-[#171815] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#171815]"
                >
                  {c.canton}
                </button>
              </th>
              <td className="px-3 py-2">
                <span title={releaseText(c.release)} className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[13px] font-medium ${c.release.released ? "bg-[#00a651] text-[#171815]" : "bg-[#ff9500] text-[#171815]"}`}>
                  {c.release.released ? "Aktiv" : "Gestoppt"}
                </span>
              </td>
              <td className="hidden xl:table-cell px-3 py-2">{ownRulesText(c.own_rules)}</td>
              <td className={TD}>{c.total}</td>
              <td className={TD}>{c.imported}</td>
              <td className={`${TD} hidden 2xl:table-cell`}>{c.rejected}</td>
              <td className={`${TD} hidden 2xl:table-cell`}>{c.scans}</td>
              <td className={TD}>{c.failed}</td>
              <td className={TD}>{c.pending}</td>
              <td className={`${TD} hidden xl:table-cell`}>{c.review}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {(hidden > 0 || showAll) && active.length > 0 && (
        <div className="border-t border-[rgba(23,24,21,0.08)] px-3 py-2 text-center">
          <button type="button" onClick={() => setShowAll((v) => !v)} className="text-sm font-medium text-[#46464a] underline underline-offset-2 hover:text-[#171815]">
            {showAll ? "Nur Kantone mit Aktivität zeigen" : `Alle ${cantons.length} Kantone zeigen (${hidden} ohne Aktivität)`}
          </button>
        </div>
      )}
    </section>
  );
}

const RULE_GROUPS: { title: string; keys: (keyof ImportFilterRules)[] }[] = [
  { title: "Dokumentarten und Quellen", keys: ["doc_types", "allowed_hosts", "http_allowed_hosts", "authority_reject"] },
  { title: "Titel des Dokuments", keys: ["title_positive", "title_negative", "title_reject_exact", "title_not_in_force", "title_amendment", "title_annex"] },
  { title: "Textanfang und Stand", keys: ["content_reject_head", "letter_head_terms", "version_date_markers"] },
];
const CHIP_LIMIT = 10;

function ruleNumber(key: keyof ImportFilterRules, value: unknown): string {
  const n = Number(value);
  if (key === "max_pdf_bytes") return `${Math.round(n / 1024 / 1024)} MB`;
  if (key === "version_min_overlap" || key === "upload_similarity_min") return `${Math.round(n * 100)} %`;
  return Number.isFinite(n) ? n.toLocaleString("de-CH") : String(value);
}

function RuleRow({ label, values, query }: { label: string; values: string[]; query: string }) {
  const [all, setAll] = useState(false);
  const hits = query ? values.filter((v) => v.toLowerCase().includes(query)) : values;
  if (query && hits.length === 0) return null;
  const shown = all || query ? hits : hits.slice(0, CHIP_LIMIT);
  return (
    <div className="grid gap-x-5 gap-y-2 px-5 py-4 min-[900px]:grid-cols-[210px_minmax(0,1fr)]">
      <dt className="text-sm font-semibold text-[#171815]">
        {label} <span className="ml-1 font-normal tabular-nums text-[#5f5f64]">{values.length}</span>
      </dt>
      <dd className="flex flex-wrap items-start gap-1.5">
        {values.length === 0 && <span className="text-[13px] text-[#5f5f64]">keine</span>}
        {shown.map((v) => (
          <span key={v} className="rounded-md bg-[#f4efe6] px-2 py-1 text-[13px] leading-tight text-[#171815]" style={{ overflowWrap: "anywhere" }}>{v}</span>
        ))}
        {!query && hits.length > CHIP_LIMIT && (
          <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className="rounded-md border border-[rgba(23,24,21,.25)] px-2 py-1 text-[13px] font-semibold leading-tight text-[#171815] hover:bg-[#171815] hover:text-white">
            {all ? "Weniger" : `+ ${hits.length - CHIP_LIMIT} weitere`}
          </button>
        )}
      </dd>
    </div>
  );
}

export function RulesPanel({ canton, rules, filters }: { canton: string; rules: ImportFilterRules; filters: FilterRow[] }) {
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const rows = filters.filter((f) => f.scope === "default" || f.scope === canton);
  const label = (key: keyof ImportFilterRules) => RULE_LISTS.find((r) => r.key === key)?.label ?? key;
  const list = (key: keyof ImportFilterRules) => (rules[key] ?? []) as string[];
  const groups = RULE_GROUPS.filter((g) => !query || g.keys.some((k) => list(k).some((v) => v.toLowerCase().includes(query))));
  const heading = "text-[15px] font-bold text-[#171815]";
  const bar = "bg-[#ccc3b3] px-5 py-3 text-[15px] font-bold text-[#171815]";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Begriff in den Regeln suchen" placeholder="Begriff in den Regeln suchen" className={`${INPUT} w-full max-w-sm`} />
        <p className="text-[13px] text-[#5f5f64]">= steht für Wortanfang, + heisst: alle Teile müssen vorkommen</p>
      </div>

      <section className={`${PANEL} overflow-hidden`}>
        <div className="grid gap-x-5 bg-[#171815] px-5 py-3 text-[13px] font-semibold uppercase tracking-wider text-[#f4efe6] min-[900px]:grid-cols-[210px_minmax(0,1fr)]">
          <span>Regel</span>
          <span className="hidden min-[900px]:block">Begriffe</span>
        </div>

        {!query && (
          <div>
            <h2 className={bar}>Grenzwerte</h2>
            <dl className="grid grid-cols-2 gap-px bg-[rgba(23,24,21,.11)] min-[900px]:grid-cols-5">
              {RULE_NUMBERS.map(({ key, label }) => (
                <div key={key} className="flex flex-col justify-between gap-2 bg-white px-5 py-3">
                  <dt className="text-[13px] leading-snug text-[#5f5f64]">{key === "max_pdf_bytes" ? "Höchste Grösse je PDF" : label}</dt>
                  <dd className="text-xl font-extrabold tabular-nums text-[#171815]">{ruleNumber(key, rules[key])}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}

        {groups.map((group) => (
          <div key={group.title}>
            <h2 className={bar}>{group.title}</h2>
            <dl className="divide-y divide-[rgba(23,24,21,.11)]">
              {group.keys.map((key) => <RuleRow key={key} label={label(key)} values={list(key)} query={query} />)}
            </dl>
          </div>
        ))}
        {query && groups.length === 0 && <p className="px-5 py-8 text-center text-sm text-[#5f5f64]">Kein Begriff gefunden.</p>}
      </section>

      <section className={`${PANEL} overflow-hidden`}>
        <h2 className={bar}>Anpassungen in der Datenbank</h2>
        <p className="px-5 pt-3 text-sm text-[#5f5f64]">Geändert werden diese Zeilen per SQL.</p>
        {rows.length === 0 ? (
          <p className="px-5 pb-4 pt-3 text-sm text-[#171815]">Keine: Es gilt der Standard im Code.</p>
        ) : (
          <ul className="mt-3 divide-y divide-[rgba(23,24,21,.11)] px-5 pb-2">
            {rows.map((row) => (
              <li key={row.scope} className="py-2 text-sm">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <strong className="text-[#171815]">{row.scope}</strong>
                  <span className="rounded-full bg-[#f4efe6] px-2.5 py-0.5 text-[12px] font-semibold text-[#46464a]">{row.active ? "aktiv" : "inaktiv, zählt nicht"}</span>
                  {row.updated_at && <span className="text-[13px] text-[#5f5f64]">Stand {formatDate(row.updated_at)}</span>}
                </div>
                {row.note && <p className="mt-1 text-[#5f5f64]">{row.note}</p>}
                <details className="mt-1">
                  <summary className="cursor-pointer text-[13px] font-semibold text-[#171815]">Inhalt anzeigen</summary>
                  <code className="mt-1 block rounded-md bg-[#f4efe6] p-3 text-[13px]" style={{ overflowWrap: "anywhere" }}>{JSON.stringify(row.rules)}</code>
                </details>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function CategorySummary({ categories, truncated }: { categories: CategoryCount[]; truncated: boolean }) {
  const sum = (group: CategoryCount["group"]) => categories.filter((c) => c.group === group).reduce((n, c) => n + c.count, 0);
  const skipped = categories.filter((c) => c.group === "skipped");
  const check = sum("check");
  const open = sum("open");
  return (
    <section aria-label="Einteilung der Dokumente im ganzen Kanton" className={`${PANEL} overflow-hidden`}>
      <div className="grid md:grid-cols-[180px_180px_minmax(0,1fr)] md:divide-x divide-[rgba(23,24,21,.09)]">
        <div className="px-5 py-4">
          <p className="text-[32px] font-extrabold leading-none tabular-nums text-[#007a3d]">{sum("imported")}</p>
          <p className="mt-1.5 text-sm text-[#46464a]">Importiert{open > 0 ? `, ${open} offen` : ""}</p>
        </div>
        <div className={`px-5 py-4 ${check > 0 ? "bg-[#ffe7bf]" : ""}`} title={CATEGORY_INFO.check.hint}>
          <p className={`text-[32px] font-extrabold leading-none tabular-nums ${check > 0 ? "text-[#b34700]" : "text-[#171815]"}`}>{check}</p>
          <p className="mt-1.5 text-sm text-[#46464a]">Zu prüfen</p>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-5 py-4">
          <div>
            <p className="text-[32px] font-extrabold leading-none tabular-nums text-[#5f5f64]">{sum("skipped")}</p>
            <p className="mt-1.5 text-sm text-[#46464a]">Ausgelassen</p>
          </div>
          <ul className="flex min-w-0 flex-1 flex-wrap gap-1.5">
            {skipped.map((c) => (
              <li key={c.category} title={CATEGORY_INFO[c.category].hint} className="rounded-full bg-[#f4efe6] px-3 py-1 text-[13px] text-[#46464a]">
                {c.label} <strong className="ml-1 tabular-nums text-[#171815]">{c.count}</strong>
              </li>
            ))}
          </ul>
        </div>
      </div>
      {truncated && <p className="border-t border-[rgba(23,24,21,.09)] px-5 py-2 text-[13px] text-[#b34700]">Nicht alle Dokumente wurden gezählt: Die Zahlen sind Untergrenzen.</p>}
    </section>
  );
}

export function DocumentRow({ doc, category, busy, onDecide }: { doc: AdminDocument; category: DocumentCategory; busy: boolean; onDecide: (doc: AdminDocument, decision: DocumentDecision) => void }) {
  const status = statusBadge(doc, category);
  const href = safeExternalUrl(doc.url);
  const checked = formatDate(doc.last_checked_at);
  const facts: [string, string][] = [
    ...(doc.reject_reason ? [["Grund", rejectReasonLabel(doc.reject_reason)] as [string, string]] : []),
    ["Geltung", doc.scope === "municipal" ? "ganze Gemeinde" : doc.scope === "parcel" ? "einzelne Grundstücke" : "offen"],
    ["Geprüft", checked || "noch nicht"],
    ...(typeof doc.ocr_cost_usd === "number" ? [["Lesekosten", `${Number(doc.ocr_cost_usd).toFixed(2)} USD`] as [string, string]] : []),
  ];
  const chip = "whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[12px] font-semibold";
  const btn = "rounded-lg border border-[rgba(23,24,21,.2)] px-3 py-1.5 text-[13px] font-semibold text-[#171815] transition-colors hover:border-[#171815] hover:bg-[#171815] hover:text-white disabled:pointer-events-none disabled:opacity-35";

  return (
    <li className="grid gap-x-6 gap-y-3 px-5 py-4 min-[1100px]:grid-cols-[minmax(0,1fr)_auto] min-[1100px]:items-center">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          {href ? (
            <a href={href} target="_blank" rel="noreferrer" className="mr-1 text-[15px] font-bold text-[#171815] underline-offset-4 hover:underline" style={{ overflowWrap: "anywhere" }}>
              {doc.title} <span aria-hidden="true" className="text-[#5f5f64]">↗</span>
            </a>
          ) : (
            <span className="mr-1 text-[15px] font-bold text-[#171815]" style={{ overflowWrap: "anywhere" }}>{doc.title}</span>
          )}
          <span className={`${chip} ${status.cls}`}>{status.label}</span>
          {doc.manual_decision && <span className={`${chip} border-[#ccc3b3]/40 bg-[#ccc3b3]/30 text-[#5f5f64]`}>{DECISION_BADGE[doc.manual_decision]}</span>}
          {doc.text_source === "ai_read" && <span className={`${chip} border-transparent bg-[#ff9500] text-[#171815]`}>{AI_READ_LABEL}</span>}
        </div>
        <dl className="mt-1.5 flex flex-wrap gap-x-6 gap-y-1 text-[13px]">
          {facts.map(([label, value]) => (
            <div key={label} className="flex gap-1.5">
              <dt className="text-[#5f5f64]">{label}</dt>
              <dd className="font-medium text-[#171815]">{value}</dd>
            </div>
          ))}
        </dl>
        {doc.reject_detail && <p className="mt-1 text-[13px] text-[#5f5f64]" style={{ overflowWrap: "anywhere" }}>{doc.reject_detail}</p>}
        {doc.version_note && <p className="mt-1 text-[13px] text-[#5f5f64]" style={{ overflowWrap: "anywhere" }}>{doc.version_note}</p>}
      </div>
      <div className="flex flex-wrap gap-1.5">
        <button type="button" disabled={busy || doc.status === "imported"} onClick={() => onDecide(doc, "force_import")} className={btn}>Trotzdem importieren</button>
        <button type="button" disabled={busy || doc.manual_decision === "exclude"} onClick={() => onDecide(doc, "exclude")} className={btn}>Ausschliessen</button>
        <button type="button" disabled={busy} onClick={() => onDecide(doc, "recheck")} className={btn}>Neu prüfen</button>
      </div>
    </li>
  );
}

/** «3 × Übergeordnetes Recht, 1 × Plan, kein Normtext» in Reihenfolge des ersten Auftretens. */
export function skippedBreakdown(categories: DocumentCategory[]): string {
  const counts = new Map<DocumentCategory, number>();
  for (const c of categories) counts.set(c, (counts.get(c) ?? 0) + 1);
  return Array.from(counts, ([c, n]) => `${n} × ${CATEGORY_INFO[c].label}`).join(", ");
}
