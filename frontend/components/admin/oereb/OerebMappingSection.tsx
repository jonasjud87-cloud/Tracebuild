"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { inputCls } from "@/components/admin/norms/admin-norm-types";

const OEREB_FEDERAL_THEMES: { code: string; label: string }[] = [
  { code: "ch.Nutzungsplanung", label: "Nutzungsplanung" },
  { code: "ch.ProjektierungszonenNationalstrassen", label: "Projektierungszonen Nationalstrassen" },
  { code: "ch.BaulinienNationalstrassen", label: "Baulinien Nationalstrassen" },
  { code: "ch.ProjektierungszonenEisenbahnanlagen", label: "Projektierungszonen Eisenbahnanlagen" },
  { code: "ch.BaulinienEisenbahnanlagen", label: "Baulinien Eisenbahnanlagen" },
  { code: "ch.ProjektierungszonenFlughafenanlagen", label: "Projektierungszonen Flughafenanlagen" },
  { code: "ch.BaulinienFlughafenanlagen", label: "Baulinien Flughafenanlagen" },
  { code: "ch.Sicherheitszonenplan", label: "Sicherheitszonenplan" },
  { code: "ch.BelasteteStandorte", label: "Belastete Standorte" },
  { code: "ch.BelasteteStandorteMilitaer", label: "Belastete Standorte Militär" },
  { code: "ch.BelasteteStandorteZivileFlugplaetze", label: "Belastete Standorte zivile Flugplätze" },
  { code: "ch.BelasteteStandorteOeffentlicherVerkehr", label: "Belastete Standorte öffentlicher Verkehr" },
  { code: "ch.Grundwasserschutzzonen", label: "Grundwasserschutzzonen" },
  { code: "ch.Grundwasserschutzareale", label: "Grundwasserschutzareale" },
  { code: "ch.Laermempfindlichkeitsstufen", label: "Lärmempfindlichkeitsstufen" },
  { code: "ch.StatischeWaldgrenzen", label: "Statische Waldgrenzen" },
  { code: "ch.Waldabstandslinien", label: "Waldabstandslinien" },
  { code: "ch.Waldreservate", label: "Waldreservate" },
];

interface OerebMapping {
  id: string;
  theme_code: string;
  category_pattern: string;
  org_id: string | null;
  active: boolean;
}

export default function OerebMappingSection() {
  const [mappings, setMappings] = useState<OerebMapping[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [themeCode, setThemeCode] = useState(OEREB_FEDERAL_THEMES[0].code);
  const [pattern, setPattern] = useState("");
  const [adding, setAdding] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get<OerebMapping[]>("/admin/oereb-mappings");
      setMappings(data ?? []);
      setLoadError(null);
    } catch (e: unknown) {
      setMappings([]);
      setLoadError(e instanceof Error ? e.message : "Zuordnungen konnten nicht geladen werden");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const p = pattern.trim().toLowerCase();
    if (!p) {
      setFormError("Bitte ein Kategorie-Muster eingeben.");
      return;
    }
    setFormError(null);
    setAdding(true);
    try {
      const created = await api.post<OerebMapping>("/admin/oereb-mappings", { theme_code: themeCode, category_pattern: p });
      setMappings((prev) =>
        [...prev, created].sort((a, b) => a.theme_code.localeCompare(b.theme_code) || a.category_pattern.localeCompare(b.category_pattern)),
      );
      setPattern("");
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "Unbekannter Fehler");
    } finally {
      setAdding(false);
    }
  }

  async function handleToggle(m: OerebMapping) {
    setBusyId(m.id);
    try {
      const updated = await api.patch<OerebMapping>("/admin/oereb-mappings", { id: m.id, active: !m.active });
      setMappings((prev) => prev.map((x) => (x.id === m.id ? { ...x, ...updated } : x)));
    } catch {
      setBusyId(null);
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(m: OerebMapping) {
    if (!confirm(`Zuordnung ${m.theme_code} → «${m.category_pattern}» löschen?`)) return;
    setBusyId(m.id);
    try {
      await api.delete("/admin/oereb-mappings", { id: m.id });
      setMappings((prev) => prev.filter((x) => x.id !== m.id));
    } catch {
      setBusyId(null);
    } finally {
      setBusyId(null);
    }
  }

  const themeLabel = (code: string) => OEREB_FEDERAL_THEMES.find((t) => t.code === code)?.label ?? code;

  const query = search.trim().toLowerCase();
  const visible = mappings.filter((m) => !query || `${themeLabel(m.theme_code)} ${m.theme_code} ${m.category_pattern}`.toLowerCase().includes(query));
  const groups = Array.from(new Set(visible.map((m) => m.theme_code)), (code) => ({ code, rows: visible.filter((m) => m.theme_code === code) }));
  const missing = OEREB_FEDERAL_THEMES.filter((t) => !mappings.some((m) => m.theme_code === t.code && m.active));
  const panel = "rounded-2xl border border-[rgba(23,24,21,0.10)] bg-white shadow-[0_10px_30px_rgba(23,24,21,0.10)]";
  const bar = "bg-[#ccc3b3] px-5 py-3 text-[15px] font-bold text-[#171815]";

  return (
    <div className="space-y-4">
      <form onSubmit={handleAdd} className={`${panel} overflow-hidden`}>
        <h2 className={bar}>Neue Zuordnung</h2>
        <div className="grid gap-3 p-5 pb-0">
        <div className="grid items-end gap-3 min-[900px]:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto]">
          <label className="min-w-0 text-sm text-[#5f5f64]">
            <span className="mb-1 block">ÖREB-Thema</span>
            <select value={themeCode} onChange={(e) => setThemeCode(e.target.value)} className={`${inputCls} h-[42px] w-full`}>
              {OEREB_FEDERAL_THEMES.map((t) => (
                <option key={t.code} value={t.code}>{t.label}</option>
              ))}
            </select>
          </label>
          <label className="min-w-0 text-sm text-[#5f5f64]">
            <span className="mb-1 block">Kategorie-Muster</span>
            <input id="tba-pattern" type="text" value={pattern} onChange={(e) => setPattern(e.target.value)} placeholder="z. B. gewässer, lärm, wald" className={`${inputCls} h-[42px] w-full`} />
          </label>
          <button type="submit" disabled={adding || !pattern.trim()} className="h-[42px] rounded-xl bg-[#171815] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#2e2e30] disabled:opacity-40">
            {adding ? "Wird gespeichert…" : "Hinzufügen"}
          </button>
        </div>
        {formError && <p role="alert" className="rounded-lg border border-transparent bg-[#d90000] px-3 py-2 text-sm text-[#ffffff]">{formError}</p>}
        </div>
        <details className="p-5 pt-3 text-sm text-[#5f5f64]">
          <summary className="cursor-pointer font-semibold text-[#171815]">Wie funktioniert die Zuordnung?</summary>
          <div className="mt-2 max-w-3xl space-y-2">
            <p>Ein ÖREB-Thema wird über die Kategorie mit Normen verknüpft. Betrifft das Thema das Grundstück, gilt eine Norm mit passender Kategorie als Antwort. Fehlt sie, meldet das Projekt eine Lücke.</p>
            <p>Das Muster «lärm» passt auf jede Kategorie, die «lärm» enthält (Gross- und Kleinschreibung egal). Berücksichtigt werden nur Bundes-Pflichtthemen und Normen, die zum Ort des Projekts gehören.</p>
          </div>
        </details>
      </form>

      {loading ? (
        <div className={`${panel} animate-pulse p-5`}><div className="h-3 w-1/3 rounded bg-[rgba(23,24,21,0.08)]" /></div>
      ) : loadError ? (
        <div className={`${panel} p-6 text-sm text-[#46464a]`}>
          {loadError}
          <p className="mt-1 text-[#5f5f64]">Ist die Migration 20260902000001_oereb.sql eingespielt?</p>
        </div>
      ) : (
        <>
          <section className={`${panel} overflow-hidden`}>
            <div className="grid gap-x-5 bg-[#171815] px-5 py-3 text-[13px] font-semibold uppercase tracking-wider text-[#f4efe6] min-[900px]:grid-cols-[320px_minmax(0,1fr)]">
              <span>Thema</span>
              <span className="hidden min-[900px]:block">Muster</span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#ccc3b3] px-5 py-2">
              <h2 className="text-[15px] font-bold text-[#171815]">
                Zuordnungen <span className="ml-3 font-medium tabular-nums text-[#46464a]">{mappings.length}</span>
              </h2>
              <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Thema oder Muster suchen" placeholder="Thema oder Muster suchen" className={`${inputCls} w-full max-w-xs`} />
            </div>
            {groups.length === 0 && <p className="px-5 py-8 text-center text-sm text-[#5f5f64]">{query ? "Keine Treffer." : "Noch keine Zuordnungen vorhanden."}</p>}
            <ul className="divide-y divide-[rgba(23,24,21,0.11)]">
              {groups.map((g) => (
                <li key={g.code} className="grid items-center gap-x-5 gap-y-2 px-5 py-3.5 min-[900px]:grid-cols-[320px_minmax(0,1fr)]">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#171815]">{themeLabel(g.code)}</p>
                    <p className="font-mono text-[12px] text-[#5f5f64]" style={{ overflowWrap: "anywhere" }}>{g.code}</p>
                  </div>
                  <ul className="flex flex-wrap gap-2">
                    {g.rows.map((m) => (
                      <li key={m.id} className={`flex items-center gap-2.5 rounded-full border py-1.5 pl-3.5 pr-2 ${m.active ? "border-transparent bg-[#f4efe6]" : "border-dashed border-[rgba(23,24,21,0.3)]"}`}>
                        <span className={`font-mono text-[13px] ${m.active ? "text-[#171815]" : "text-[#5f5f64]"}`} style={{ overflowWrap: "anywhere" }}>{m.category_pattern}</span>
                        {m.org_id && <span className="rounded-full bg-white px-2 text-[11px] font-semibold text-[#46464a]">Organisation</span>}
                        <button type="button" role="switch" aria-checked={m.active} onClick={() => handleToggle(m)} disabled={busyId === m.id} title={m.active ? "Aktiv, zum Ausschalten klicken" : "Inaktiv, zum Einschalten klicken"} aria-label={`Muster ${m.category_pattern} aktiv`} className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors disabled:opacity-40 ${m.active ? "bg-[#171815]" : "bg-[#8c8b8e]"}`}>
                          <span className={`inline-block h-3 w-3 rounded-full bg-white transition-transform ${m.active ? "translate-x-3.5" : "translate-x-0.5"}`} />
                        </button>
                        <button type="button" onClick={() => handleDelete(m)} disabled={busyId === m.id} title="Löschen" aria-label={`Muster ${m.category_pattern} löschen`} className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-base leading-none text-[#5f5f64] hover:bg-[#ffdcd9] hover:text-[#d90000] disabled:opacity-40">×</button>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </section>

          {missing.length > 0 && !query && (
            <section className={`${panel} overflow-hidden`}>
              <div className="bg-[#171815] px-5 py-3 text-[13px] font-semibold uppercase tracking-wider text-[#f4efe6]">Thema</div>
              <h2 className={bar}>
                Themen ohne aktive Zuordnung <span className="ml-3 font-medium tabular-nums text-[#46464a]">{missing.length}</span>
              </h2>
              <p className="px-5 pt-3 text-sm text-[#5f5f64]">Anklicken übernimmt das Thema oben ins Formular.</p>
              <div className="flex flex-wrap gap-2 px-5 pb-5 pt-3">
                {missing.map((t) => (
                  <button key={t.code} type="button" onClick={() => { setThemeCode(t.code); document.getElementById("tba-pattern")?.focus(); }} className="rounded-full border border-[rgba(23,24,21,0.2)] px-3 py-1.5 text-[13px] font-semibold text-[#171815] transition-colors hover:border-[#171815] hover:bg-[#171815] hover:text-white">
                    {t.label}
                  </button>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
