"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LINK_KINDS, MILESTONE_STATUS, PHASES, type ProductDetail } from "@/lib/products/types";
import { productsApi } from "./api";
import { formatDate } from "./format";
import LiveMetrics from "./LiveMetrics";
import PhaseSteps from "./PhaseSteps";
import styles from "./products.module.css";

type TabKey = "roadmap" | "releases" | "team" | "links";
const TABS: { key: TabKey; label: string }[] = [
  { key: "roadmap", label: "Roadmap und Meilensteine" },
  { key: "releases", label: "Releases und Changelog" },
  { key: "team", label: "Team und Verantwortliche" },
  { key: "links", label: "Dokumente und Links" },
];

type Setter = (d: ProductDetail) => void;
type Reporter = (msg: string) => void;

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className={styles.field}>{label}{children}</label>;
}

function RoadmapTab({ d, set, report }: { d: ProductDetail; set: Setter; report: Reporter }) {
  const slug = d.product.slug;
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("");
  const total = d.milestones.length;
  const done = d.milestones.filter((m) => m.status === "erledigt").length;

  const add = async () => {
    const res = await productsApi.addItem(slug, "milestones", { title, description, dueDate: dueDate || null });
    if (!res.ok) return report(res.error);
    set(res.data);
    setTitle("");
    setDescription("");
    setDueDate("");
    setOpen(false);
  };
  const setStatus = async (id: string, status: string) => {
    const res = await productsApi.updateItem(slug, "milestones", { id, status });
    if (res.ok) set(res.data);
    else report(res.error);
  };
  const remove = async (id: string) => {
    const res = await productsApi.removeItem(slug, "milestones", id);
    if (res.ok) set(res.data);
    else report(res.error);
  };

  return (
    <>
      <div className={styles.sectionHead}>
        <h2 className={styles.sectionTitle}>{total ? `${done} von ${total} erledigt` : "Meilensteine"}</h2>
        {d.canEdit && <button type="button" className={`${styles.btn} ${styles.btnSmall}`} onClick={() => setOpen((v) => !v)}>{open ? "Abbrechen" : "Meilenstein hinzufügen"}</button>}
      </div>
      {total > 0 && <div className={styles.progress}><div className={styles.progressBar} style={{ width: `${(done / total) * 100}%` }} /></div>}
      {open && (
        <div className={styles.form}>
          <Field label="Titel"><input className={styles.input} value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} /></Field>
          <Field label="Beschreibung"><input className={styles.input} value={description} maxLength={400} onChange={(e) => setDescription(e.target.value)} /></Field>
          <Field label="Fällig am"><input className={styles.input} type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} /></Field>
          <div><button type="button" className={`${styles.btn} ${styles.btnPrimary} ${styles.btnSmall}`} disabled={!title.trim()} onClick={add}>Speichern</button></div>
        </div>
      )}
      {total === 0 ? <p className={styles.empty}>Noch keine Meilensteine erfasst.</p> : (
        <ul className={styles.list}>
          {d.milestones.map((m) => (
            <li key={m.id} className={styles.row}>
              <div className={styles.rowMain}>
                <div className={styles.rowTitle}>{m.title}</div>
                {m.description && <p className={styles.rowText}>{m.description}</p>}
                <div className={styles.rowMeta}>{m.status === "erledigt" && m.doneAt ? `Erledigt am ${formatDate(m.doneAt)}` : m.dueDate ? `Fällig ${formatDate(m.dueDate)}` : "Ohne Termin"}</div>
              </div>
              <div className={styles.rowActions}>
                {d.canEdit ? (
                  <select className={styles.input} value={m.status} onChange={(e) => setStatus(m.id, e.target.value)} aria-label="Status">
                    {MILESTONE_STATUS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                  </select>
                ) : <span className={styles.status} data-s={m.status}>{MILESTONE_STATUS.find((s) => s.value === m.status)?.label}</span>}
                {d.canEdit && <button type="button" className={`${styles.btn} ${styles.btnSmall} ${styles.btnDanger}`} onClick={() => remove(m.id)}>Löschen</button>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function ReleasesTab({ d, set, report }: { d: ProductDetail; set: Setter; report: Reporter }) {
  const slug = d.product.slug;
  const [open, setOpen] = useState(false);
  const [version, setVersion] = useState("");
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [releasedAt, setReleasedAt] = useState(new Date().toISOString().slice(0, 10));

  const add = async () => {
    const res = await productsApi.addItem(slug, "releases", { version, title, notes, releasedAt });
    if (!res.ok) return report(res.error);
    set(res.data);
    setVersion("");
    setTitle("");
    setNotes("");
    setOpen(false);
  };
  const remove = async (id: string) => {
    const res = await productsApi.removeItem(slug, "releases", id);
    if (res.ok) set(res.data);
    else report(res.error);
  };

  return (
    <>
      <div className={styles.sectionHead}>
        <h2 className={styles.sectionTitle}>Changelog</h2>
        {d.canEdit && <button type="button" className={`${styles.btn} ${styles.btnSmall}`} onClick={() => setOpen((v) => !v)}>{open ? "Abbrechen" : "Release hinzufügen"}</button>}
      </div>
      {open && (
        <div className={styles.form}>
          <div className={styles.formRow}>
            <Field label="Version"><input className={styles.input} value={version} maxLength={30} placeholder="z. B. 1.2.0" onChange={(e) => setVersion(e.target.value)} /></Field>
            <Field label="Datum"><input className={styles.input} type="date" value={releasedAt} onChange={(e) => setReleasedAt(e.target.value)} /></Field>
          </div>
          <Field label="Titel"><input className={styles.input} value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} /></Field>
          <Field label="Änderungen"><textarea className={styles.input} value={notes} maxLength={4000} onChange={(e) => setNotes(e.target.value)} /></Field>
          <div><button type="button" className={`${styles.btn} ${styles.btnPrimary} ${styles.btnSmall}`} disabled={!version.trim()} onClick={add}>Speichern</button></div>
        </div>
      )}
      {d.releases.length === 0 ? <p className={styles.empty}>Noch keine Releases erfasst.</p> : (
        <ul className={styles.list}>
          {d.releases.map((r) => (
            <li key={r.id} className={styles.row}>
              <div className={styles.rowMain}>
                <div className={styles.rowTitle}>{r.version}{r.title ? ` – ${r.title}` : ""}</div>
                <div className={styles.rowMeta}>{formatDate(r.releasedAt)}</div>
                {r.notes && <p className={styles.rowText}>{r.notes}</p>}
              </div>
              {d.canEdit && <div className={styles.rowActions}><button type="button" className={`${styles.btn} ${styles.btnSmall} ${styles.btnDanger}`} onClick={() => remove(r.id)}>Löschen</button></div>}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function TeamTab({ d, set, report }: { d: ProductDetail; set: Setter; report: Reporter }) {
  const slug = d.product.slug;
  const available = d.team.filter((t) => !d.members.some((m) => m.userId === t.id));
  const [userId, setUserId] = useState("");
  const [role, setRole] = useState("");

  const add = async () => {
    const res = await productsApi.addItem(slug, "members", { userId, role });
    if (!res.ok) return report(res.error);
    set(res.data);
    setUserId("");
    setRole("");
  };
  const remove = async (id: string) => {
    const res = await productsApi.removeItem(slug, "members", id);
    if (res.ok) set(res.data);
    else report(res.error);
  };
  const rename = async (id: string, value: string) => {
    if (!value.trim()) return;
    const res = await productsApi.updateItem(slug, "members", { id, role: value });
    if (res.ok) set(res.data);
    else report(res.error);
  };

  return (
    <>
      <div className={styles.sectionHead}><h2 className={styles.sectionTitle}>Verantwortliche</h2></div>
      {d.canEdit && (
        <div className={styles.form}>
          <div className={styles.formRow}>
            <Field label="Person">
              <select className={styles.input} value={userId} onChange={(e) => setUserId(e.target.value)}>
                <option value="">Auswählen</option>
                {available.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </Field>
            <Field label="Rolle"><input className={styles.input} value={role} maxLength={60} placeholder="z. B. Produktverantwortung" onChange={(e) => setRole(e.target.value)} /></Field>
          </div>
          <div><button type="button" className={`${styles.btn} ${styles.btnPrimary} ${styles.btnSmall}`} disabled={!userId || !role.trim()} onClick={add}>Hinzufügen</button></div>
        </div>
      )}
      {d.members.length === 0 ? <p className={styles.empty}>Noch niemand zugeordnet.</p> : (
        <ul className={styles.list}>
          {d.members.map((m) => (
            <li key={m.id} className={styles.row}>
              <span className={styles.avatar} style={{ background: m.color, width: 38, height: 38, marginLeft: 0, fontSize: 13 }}>{m.initials}</span>
              <div className={styles.rowMain}>
                <div className={styles.rowTitle}>{m.name}</div>
                {d.canEdit ? (
                  <input className={styles.input} style={{ marginTop: 6 }} defaultValue={m.role} maxLength={60} onBlur={(e) => e.target.value !== m.role && rename(m.id, e.target.value)} aria-label="Rolle" />
                ) : <div className={styles.rowMeta}>{m.role}</div>}
              </div>
              {d.canEdit && <div className={styles.rowActions}><button type="button" className={`${styles.btn} ${styles.btnSmall} ${styles.btnDanger}`} onClick={() => remove(m.id)}>Entfernen</button></div>}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function LinksTab({ d, set, report }: { d: ProductDetail; set: Setter; report: Reporter }) {
  const slug = d.product.slug;
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [url, setUrl] = useState("");
  const [kind, setKind] = useState("doc");

  const add = async () => {
    const res = await productsApi.addItem(slug, "links", { label, url, kind });
    if (!res.ok) return report(res.error);
    set(res.data);
    setLabel("");
    setUrl("");
    setOpen(false);
  };
  const remove = async (id: string) => {
    const res = await productsApi.removeItem(slug, "links", id);
    if (res.ok) set(res.data);
    else report(res.error);
  };

  return (
    <>
      <div className={styles.sectionHead}>
        <h2 className={styles.sectionTitle}>Dokumente und Links</h2>
        {d.canEdit && <button type="button" className={`${styles.btn} ${styles.btnSmall}`} onClick={() => setOpen((v) => !v)}>{open ? "Abbrechen" : "Link hinzufügen"}</button>}
      </div>
      {open && (
        <div className={styles.form}>
          <div className={styles.formRow}>
            <Field label="Bezeichnung"><input className={styles.input} value={label} maxLength={80} onChange={(e) => setLabel(e.target.value)} /></Field>
            <Field label="Art">
              <select className={styles.input} value={kind} onChange={(e) => setKind(e.target.value)}>
                {LINK_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
              </select>
            </Field>
          </div>
          <Field label="Adresse"><input className={styles.input} value={url} maxLength={300} placeholder="https://… oder /admin" onChange={(e) => setUrl(e.target.value)} /></Field>
          <div><button type="button" className={`${styles.btn} ${styles.btnPrimary} ${styles.btnSmall}`} disabled={!label.trim() || !url.trim()} onClick={add}>Speichern</button></div>
        </div>
      )}
      {d.links.length === 0 ? <p className={styles.empty}>Noch keine Links erfasst.</p> : (
        <ul className={styles.list}>
          {d.links.map((l) => {
            const internal = l.url.startsWith("/");
            return (
              <li key={l.id} className={styles.row}>
                <div className={styles.rowMain}>
                  <div className={styles.rowTitle}>
                    {internal ? <Link href={l.url} className={styles.link}>{l.label}</Link> : <a href={l.url} target="_blank" rel="noopener noreferrer" className={styles.link}>{l.label}</a>}
                  </div>
                  <div className={styles.rowMeta}>{LINK_KINDS.find((k) => k.value === l.kind)?.label} · {l.url}</div>
                </div>
                {d.canEdit && <div className={styles.rowActions}><button type="button" className={`${styles.btn} ${styles.btnSmall} ${styles.btnDanger}`} onClick={() => remove(l.id)}>Löschen</button></div>}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

export default function ProductDetailView({ slug }: { slug: string }) {
  const router = useRouter();
  const [d, setD] = useState<ProductDetail | null>(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<TabKey>("roadmap");
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ name: "", tagline: "", description: "", phase: "entwicklung", version: "", appUrl: "", adminUrl: "", websiteUrl: "" });

  const load = useCallback(async () => {
    const res = await productsApi.detail(slug);
    if (res.ok) {
      setD(res.data);
      setError("");
    } else setError(res.error);
  }, [slug]);

  useEffect(() => {
    void load();
  }, [load]);

  const startEdit = () => {
    if (!d) return;
    const p = d.product;
    setDraft({ name: p.name, tagline: p.tagline, description: p.description, phase: p.phase, version: p.version, appUrl: p.appUrl, adminUrl: p.adminUrl, websiteUrl: p.websiteUrl });
    setEditing(true);
  };
  const save = async () => {
    const res = await productsApi.update(slug, draft);
    if (!res.ok) return setError(res.error);
    setD(res.data);
    setEditing(false);
    setError("");
  };
  const del = async () => {
    if (!d || !window.confirm(`„${d.product.name}“ mit allen Einträgen löschen?`)) return;
    const res = await productsApi.remove(slug);
    if (res.ok) router.push("/portal/produkte");
    else setError(res.error);
  };
  const set: Setter = (next) => {
    setD(next);
    setError("");
  };

  if (!d) {
    return (
      <div className={styles.wrap}>
        <Link href="/portal/produkte" className={styles.back}>Zurück zu Produkte</Link>
        {error ? <p className={styles.error}>{error}</p> : <div className={styles.skeleton} />}
      </div>
    );
  }

  const p = d.product;
  const quick = [
    { label: "Anwendung öffnen", href: p.appUrl },
    ...(d.isAdmin ? [{ label: "Adminportal", href: p.adminUrl }] : []),
    { label: "Website", href: p.websiteUrl },
  ].filter((l) => l.href);

  return (
    <div className={styles.wrap}>
      <Link href="/portal/produkte" className={styles.back}>Zurück zu Produkte</Link>
      <div className={styles.banner}>
      <div className={styles.head}>
        <div>
                    <h1 className={styles.title}>{p.name}</h1>
          {p.tagline && <p className={styles.lead}>{p.tagline}</p>}
        </div>
        <span className={styles.badge} data-phase={p.phase}>{PHASES.find((x) => x.value === p.phase)?.label}{p.version ? ` · ${p.version}` : ""}</span>
      </div>
      {p.description && <p className={styles.lead} style={{ maxWidth: 820 }}>{p.description}</p>}
      {quick.length > 0 && (
        <div className={styles.quick}>
          {quick.map((l) => (
            l.href.startsWith("/")
              ? <Link key={l.label} href={l.href} className={`${styles.btn} ${styles.btnPrimary}`}>{l.label}</Link>
              : <a key={l.label} href={l.href} target="_blank" rel="noopener noreferrer" className={`${styles.btn} ${styles.btnPrimary}`}>{l.label}</a>
          ))}
          {d.canEdit && <button type="button" className={styles.btn} onClick={editing ? () => setEditing(false) : startEdit}>{editing ? "Abbrechen" : "Produkt bearbeiten"}</button>}
        </div>
      )}
      {quick.length === 0 && d.canEdit && <div className={styles.quick}><button type="button" className={styles.btn} onClick={editing ? () => setEditing(false) : startEdit}>{editing ? "Abbrechen" : "Produkt bearbeiten"}</button></div>}

      </div>

      {error && <p className={styles.error} style={{ marginTop: 14 }}>{error}</p>}

      {editing && (
        <div className={styles.form} style={{ marginTop: 18 }}>
          <div className={styles.formRow}>
            <Field label="Name"><input className={styles.input} value={draft.name} maxLength={80} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></Field>
            <Field label="Phase">
              <select className={styles.input} value={draft.phase} onChange={(e) => setDraft({ ...draft, phase: e.target.value })}>
                {PHASES.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
              </select>
            </Field>
            <Field label="Version"><input className={styles.input} value={draft.version} maxLength={30} onChange={(e) => setDraft({ ...draft, version: e.target.value })} /></Field>
          </div>
          <Field label="Kurzbeschreibung"><input className={styles.input} value={draft.tagline} maxLength={160} onChange={(e) => setDraft({ ...draft, tagline: e.target.value })} /></Field>
          <Field label="Beschreibung"><textarea className={styles.input} value={draft.description} maxLength={2000} onChange={(e) => setDraft({ ...draft, description: e.target.value })} /></Field>
          <div className={styles.formRow}>
            <Field label="Anwendung (Link)"><input className={styles.input} value={draft.appUrl} onChange={(e) => setDraft({ ...draft, appUrl: e.target.value })} /></Field>
            <Field label="Adminportal (Link)"><input className={styles.input} value={draft.adminUrl} onChange={(e) => setDraft({ ...draft, adminUrl: e.target.value })} /></Field>
            <Field label="Website (Link)"><input className={styles.input} value={draft.websiteUrl} onChange={(e) => setDraft({ ...draft, websiteUrl: e.target.value })} /></Field>
          </div>
          <div style={{ display: "flex", gap: 10, justifyContent: "space-between" }}>
            <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} disabled={!draft.name.trim()} onClick={save}>Speichern</button>
            <button type="button" className={`${styles.btn} ${styles.btnDanger}`} onClick={del}>Produkt löschen</button>
          </div>
        </div>
      )}

      <PhaseSteps phase={p.phase} />

      {p.metricsSource === "architect" && <div style={{ marginTop: 4 }}><LiveMetrics isAdmin={d.isAdmin} title={`Nutzung ${p.name}`} /></div>}

      <div className={styles.tabs} role="tablist">
        {TABS.map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} className={styles.tab} data-active={tab === t.key} onClick={() => setTab(t.key)}>{t.label}</button>
        ))}
      </div>
      <section className={styles.section} style={{ marginTop: 16 }}>
        {tab === "roadmap" && <RoadmapTab d={d} set={set} report={setError} />}
        {tab === "releases" && <ReleasesTab d={d} set={set} report={setError} />}
        {tab === "team" && <TeamTab d={d} set={set} report={setError} />}
        {tab === "links" && <LinksTab d={d} set={set} report={setError} />}
      </section>
    </div>
  );
}
