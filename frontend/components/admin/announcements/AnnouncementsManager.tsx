"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import ConfirmDialog from "@/components/admin/analyses/ConfirmDialog";
import Toast from "@/components/admin/Toast";
import PageHeader from "@/components/admin/shell/PageHeader";
import type { ToastMessage } from "@/components/admin/types";
import { organizationService } from "@/lib/services/organizationService";
import AnnouncementFormDialog, { type AnnouncementPayload, type OrgOption } from "./AnnouncementFormDialog";
import { TYPE_OPTIONS, type Announcement, type AnnouncementState, type AnnouncementType } from "./types";
import { formatDateTime } from "./time";
import { EMPTY_FILTER, audienceOptions, filterAnnouncements, isFiltered, type AnnouncementFilter } from "./filter";

const API = "/api/v1/admin/announcements";

const TYPE_BADGE: Record<AnnouncementType, string> = {
  info: "border-[#ccc3b3]/30 bg-[#ccc3b3]/10 text-[#5f5f64]",
  warning: "border-transparent bg-[#ff9500] text-[#171815]",
  maintenance: "border-transparent bg-[#ff9500] text-[#171815]",
  critical: "border-transparent bg-[#d90000] text-[#ffffff]",
};

const STATE_BADGE: Record<AnnouncementState, { label: string; cls: string }> = {
  scheduled: { label: "Geplant", cls: "border-[#ccc3b3]/30 bg-[#ccc3b3]/10 text-[#5f5f64]" },
  live: { label: "Live", cls: "border-transparent bg-[#00a651] text-[#171815]" },
  expired: { label: "Abgelaufen", cls: "border-[#8c8b8e] bg-[rgba(23,24,21,.05)] text-[#5f5f64]" },
  disabled: { label: "Deaktiviert", cls: "border-[#8c8b8e] bg-[rgba(23,24,21,.05)] text-[#5f5f64]" },
};

const FIELD = "rounded-xl border border-[#8c8b8e] bg-white px-3 py-2 text-sm text-[#171815] focus:outline-none focus:ring-2 focus:ring-[rgba(204,195,179,.55)] focus:border-[#171815]";
const LABEL = "mb-1 block text-sm text-[#5f5f64]";

const ACTION_BTN = "rounded-lg border border-[rgba(23,24,21,.2)] px-3 py-1.5 text-[13px] font-semibold text-[#171815] transition-colors hover:border-[#171815] hover:bg-[#171815] hover:text-white disabled:pointer-events-none disabled:opacity-35";
const PANEL = "rounded-2xl border border-[rgba(23,24,21,0.10)] bg-white shadow-[0_10px_30px_rgba(23,24,21,0.10)]";

function typeLabel(t: AnnouncementType) {
  return TYPE_OPTIONS.find(o => o.value === t)?.label ?? t;
}

function excerpt(text: string, max = 110) {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      ...init,
      headers: init?.body ? { "Content-Type": "application/json" } : undefined,
    });
  } catch {
    throw new Error("Keine Verbindung zum Server.");
  }
  let json: { data?: T; error?: string } | null = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  if (!res.ok) throw new Error(json?.error ?? "Die Anfrage ist fehlgeschlagen.");
  return json?.data as T;
}

function Skeleton() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Ankündigungen werden geladen">
      {[0, 1, 2].map(i => (
        <div key={i} className="h-24 animate-pulse rounded-2xl border border-[rgba(23,24,21,.08)] bg-[rgba(23,24,21,.05)]" />
      ))}
    </div>
  );
}

export default function AnnouncementsManager() {
  const [items, setItems] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [orgs, setOrgs] = useState<OrgOption[]>([]);
  const [orgsLoading, setOrgsLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Announcement | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [deleting, setDeleting] = useState<Announcement | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [filter, setFilter] = useState<AnnouncementFilter>(EMPTY_FILTER);
  const visible = useMemo(() => filterAnnouncements(items, filter), [items, filter]);
  const audiences = useMemo(() => audienceOptions(items), [items]);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((type: ToastMessage["type"], message: string) => {
    setToasts(prev => [...prev, { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, type, message }]);
  }, []);
  const removeToast = useCallback((id: string) => setToasts(prev => prev.filter(t => t.id !== id)), []);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await request<Announcement[]>(API, { cache: "no-store" });
      setItems(Array.isArray(data) ? data : []);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Ankündigungen konnten nicht geladen werden.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    organizationService
      .list()
      .then(list => setOrgs(list.map(o => ({ id: o.id, name: o.name }))))
      .catch(() => setOrgs([]))
      .finally(() => setOrgsLoading(false));
  }, [load]);

  function openCreate() {
    setEditing(null);
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(a: Announcement) {
    setEditing(a);
    setFormError(null);
    setFormOpen(true);
  }

  function closeForm() {
    if (saving) return;
    setFormOpen(false);
    setEditing(null);
    setFormError(null);
  }

  async function handleSubmit(payload: AnnouncementPayload) {
    setSaving(true);
    setFormError(null);
    try {
      if (editing) {
        await request(`${API}/${editing.id}`, { method: "PATCH", body: JSON.stringify(payload) });
      } else {
        await request(API, { method: "POST", body: JSON.stringify(payload) });
      }
      pushToast("success", editing ? "Ankündigung gespeichert." : "Ankündigung erstellt.");
      setSaving(false);
      setFormOpen(false);
      setEditing(null);
      await load();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Speichern fehlgeschlagen.";
      setFormError(msg);
      pushToast("error", msg);
      setSaving(false);
    }
  }

  async function toggleActive(a: Announcement) {
    setBusyId(a.id);
    try {
      await request(`${API}/${a.id}`, { method: "PATCH", body: JSON.stringify({ active: !a.active }) });
      pushToast("success", a.active ? "Ankündigung deaktiviert." : "Ankündigung aktiviert.");
      await load();
    } catch (e) {
      pushToast("error", e instanceof Error ? e.message : "Aktion fehlgeschlagen.");
    } finally {
      setBusyId(null);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await request(`${API}/${deleting.id}`, { method: "DELETE" });
      pushToast("success", "Ankündigung gelöscht.");
      setDeleting(null);
      await load();
    } catch (e) {
      pushToast("error", e instanceof Error ? e.message : "Löschen fehlgeschlagen.");
    } finally {
      setDeleteBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-[1680px]">
      <div className="space-y-6">
      <PageHeader
        variant="hero"
        photo="haus3"
        overlap={false}
        eyebrow="Kommunikation"
        title="Ankündigungen"
        subtitle="Wartungs- und Hinweisbanner für alle Nutzer oder eine einzelne Organisation."
        actions={
          <button type="button" onClick={openCreate} className="tba-pill-btn">
            Neue Ankündigung
          </button>
        }
      />

      {items.length > 0 && (
        <div role="group" aria-label="Nach Status filtern" className={`${PANEL} grid grid-cols-2 gap-px overflow-hidden bg-[rgba(23,24,21,.09)] min-[900px]:grid-cols-5`}>
          {([["all", "Gesamt"], ["live", "Live"], ["scheduled", "Geplant"], ["expired", "Abgelaufen"], ["disabled", "Deaktiviert"]] as const).map(([key, label]) => {
            const active = filter.state === key;
            return (
              <button key={key} type="button" aria-pressed={active} onClick={() => setFilter(f => ({ ...f, state: key }))} className={`px-5 py-4 text-left transition-colors max-[899px]:first:col-span-2 ${active ? "bg-[#171815] text-white" : "bg-white text-[#171815] hover:bg-[#f4efe6]"}`}>
                <span className="block text-[28px] font-extrabold leading-none tabular-nums">{key === "all" ? items.length : items.filter(a => a.state === key).length}</span>
                <span className={`mt-1.5 block text-sm ${active ? "text-white/75" : "text-[#46464a]"}`}>{label}</span>
              </button>
            );
          })}
        </div>
      )}

      {loading && items.length === 0 ? (
        <Skeleton />
      ) : loadError ? (
        <div role="alert" className="rounded-2xl border border-[#d90000]/30 bg-[#d90000]/10 p-6 text-center">
          <p className="mb-4 text-sm text-[#d90000]">{loadError}</p>
          <button type="button" onClick={load} className={ACTION_BTN}>Erneut versuchen</button>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#8c8b8e] bg-[rgba(23,24,21,.05)] p-10 text-center">
          <p className="mb-1 text-base font-semibold text-[#171815]">Noch keine Ankündigungen</p>
          <p className="mb-5 text-sm text-[#5f5f64]">Legen Sie die erste Ankündigung an, um Nutzer über Wartungen oder Änderungen zu informieren.</p>
          <button
            type="button"
            onClick={openCreate}
            className="rounded-xl tba-btn bg-[#171815] hover:bg-[#2e2e30] px-4 py-2.5 text-sm font-semibold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#171815]"
          >
            Neue Ankündigung
          </button>
        </div>
      ) : (
        <>
        <div className={`${PANEL} p-4`}>
          <div className="grid gap-3 min-[900px]:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)]">
            <label className="min-w-0">
              <span className={LABEL}>Suche</span>
              <input type="search" value={filter.query} onChange={e => setFilter(f => ({ ...f, query: e.target.value }))} placeholder="Titel, Text, Organisation oder Autor" className={`${FIELD} h-[42px] w-full`} />
            </label>
            <label className="min-w-0">
              <span className={LABEL}>Art</span>
              <select value={filter.type} onChange={e => setFilter(f => ({ ...f, type: e.target.value as AnnouncementFilter["type"] }))} className={`${FIELD} h-[42px] w-full`}>
                <option value="all">Alle Arten</option>
                {TYPE_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </label>
            <label className="min-w-0">
              <span className={LABEL}>Zielgruppe</span>
              <select value={filter.audience} onChange={e => setFilter(f => ({ ...f, audience: e.target.value }))} className={`${FIELD} h-[42px] w-full`}>
                <option value="all">Alle Zielgruppen</option>
                {audiences.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </label>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[13px]">
            <p className="text-[#5f5f64]" aria-live="polite">{visible.length} von {items.length} Ankündigungen</p>
            {isFiltered(filter) && (
              <button type="button" onClick={() => setFilter(EMPTY_FILTER)} className="font-semibold text-[#171815] underline underline-offset-4">Filter zurücksetzen</button>
            )}
          </div>
        </div>
        {visible.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#8c8b8e] bg-[rgba(23,24,21,.05)] p-8 text-center text-sm text-[#46464a]">
            Keine Ankündigung passt zu diesen Filtern.
          </div>
        ) : (
        <div className={`${PANEL} overflow-hidden`}>
        <div className="flex items-center justify-between bg-[#171815] px-5 py-3 text-[13px] font-semibold uppercase tracking-wider text-[#f4efe6]">
          <span>Ankündigung</span>
          <span>Aktionen</span>
        </div>
        <ul className="divide-y divide-[rgba(23,24,21,.11)]" aria-busy={loading}>
          {visible.map(a => {
            const st = STATE_BADGE[a.state];
            const busy = busyId === a.id;
            return (
              <li key={a.id} className="grid gap-x-6 gap-y-3 px-5 py-4 min-[1100px]:grid-cols-[minmax(0,1fr)_auto] min-[1100px]:items-center">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="mr-1 text-[15px] font-bold text-[#171815]" style={{ overflowWrap: "anywhere" }}>{a.title}</h2>
                    <span className={`rounded-full border px-2.5 py-0.5 text-[12px] font-semibold ${st.cls}`}>{st.label}</span>
                    <span className={`rounded-full border px-2.5 py-0.5 text-[12px] font-semibold ${TYPE_BADGE[a.type]}`}>{typeLabel(a.type)}</span>
                  </div>
                  <p className="mt-1 text-sm text-[#46464a]" style={{ overflowWrap: "anywhere" }}>{excerpt(a.message)}</p>
                  <dl className="mt-1.5 flex flex-wrap gap-x-6 gap-y-1 text-[13px]">
                    {[
                      ["Für", a.orgId ? (a.orgName ?? "Organisation") : "Alle Nutzer"],
                      ["Von", formatDateTime(a.startsAt)],
                      ["Bis", a.endsAt ? formatDateTime(a.endsAt) : "ohne Ende"],
                      ...(a.createdByEmail ? [["Erstellt von", a.createdByEmail]] : []),
                    ].map(([label, value]) => (
                      <div key={label} className="flex gap-1.5">
                        <dt className="text-[#5f5f64]">{label}</dt>
                        <dd className="font-medium text-[#171815]" style={{ overflowWrap: "anywhere" }}>{value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" onClick={() => openEdit(a)} disabled={busy} className={ACTION_BTN}>Bearbeiten</button>
                  <button type="button" onClick={() => toggleActive(a)} disabled={busy} className={ACTION_BTN}>
                    {busy ? "Bitte warten …" : a.active ? "Deaktivieren" : "Aktivieren"}
                  </button>
                  <button type="button" onClick={() => setDeleting(a)} disabled={busy} className="rounded-lg border border-[rgba(217,0,0,.35)] px-3 py-1.5 text-[13px] font-semibold text-[#d90000] transition-colors hover:bg-[#ffdcd9] disabled:pointer-events-none disabled:opacity-35">Löschen</button>
                </div>
              </li>
            );
          })}
        </ul>
        </div>
        )}
        </>
      )}
      </div>

      {formOpen && (
        <AnnouncementFormDialog
          existing={editing}
          orgs={orgs}
          orgsLoading={orgsLoading}
          saving={saving}
          serverError={formError}
          onSubmit={handleSubmit}
          onClose={closeForm}
        />
      )}

      {deleting && (
        <ConfirmDialog
          title="Ankündigung löschen?"
          description={`«${excerpt(deleting.title, 60)}» wird endgültig gelöscht und ist für Nutzer nicht mehr sichtbar.`}
          confirmLabel="Löschen"
          busy={deleteBusy}
          onConfirm={confirmDelete}
          onClose={() => { if (!deleteBusy) setDeleting(null); }}
        />
      )}

      <Toast toasts={toasts} onRemove={removeToast} />
    </div>
  );
}
