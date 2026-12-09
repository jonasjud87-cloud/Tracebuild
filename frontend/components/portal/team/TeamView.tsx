"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { lastSeenLabel } from "@/components/portal/comm/presence";
import type { TeamData, TeamPerson } from "@/lib/team/types";
import { buildTree, descendantCount, isDescendant, wouldCycle, type TreeNode } from "@/lib/team/tree";
import { teamApi } from "./api";
import styles from "./team.module.css";

type View = "org" | "products" | "directory";
const NONE = "__none__";

function Avatar({ p, size = 40 }: { p: TeamPerson; size?: number }) {
  return <span className={styles.avatar} style={{ width: size, height: size, fontSize: Math.round(size * 0.38), background: p.color }}>{p.initials}</span>;
}

type DragState = { id: string; src: string | null } | null;

type NodeProps = {
  p: TeamPerson;
  selected: boolean;
  canEdit: boolean;
  dragging: boolean;
  over: "ok" | "no" | null;
  badge?: number;
  src?: string | null;
  onSelect: (id: string) => void;
  onDragStart: (id: string, src: string | null) => void;
  onDragEnd: () => void;
  onOver?: (id: string) => void;
  onLeave?: () => void;
  onDropOn?: (id: string) => void;
};

function PersonNode({ p, selected, canEdit, dragging, over, badge, src = null, onSelect, onDragStart, onDragEnd, onOver, onLeave, onDropOn }: NodeProps) {
  return (
    <button
      type="button"
      className={styles.node}
      data-selected={selected}
      data-drag={canEdit}
      data-dragging={dragging}
      data-over={over ?? undefined}
      draggable={canEdit}
      onClick={() => onSelect(p.id)}
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", p.id);
        e.dataTransfer.effectAllowed = "move";
        onDragStart(p.id, src);
      }}
      onDragEnd={onDragEnd}
      onDragOver={onOver ? (e) => { e.preventDefault(); onOver(p.id); } : undefined}
      onDragLeave={onLeave}
      onDrop={onDropOn ? (e) => { e.preventDefault(); onDropOn(p.id); } : undefined}
    >
      <Avatar p={p} size={38} />
      <span className={styles.nodeText}>
        <div className={styles.nodeName}>{p.name}</div>
        <div className={styles.nodeRole}>{p.position}</div>
        {p.department && <span className={styles.nodeDept}>{p.department}</span>}
      </span>
      {badge ? <span className={styles.count} title="Unterstellte Personen">{badge}</span> : null}
    </button>
  );
}

export default function TeamView() {
  const [data, setData] = useState<TeamData | null>(null);
  const [error, setError] = useState("");
  const [view, setView] = useState<View>("org");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [drag, setDrag] = useState<DragState>(null);
  const [overKey, setOverKey] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [dept, setDept] = useState("");

  const load = useCallback(async () => {
    const res = await teamApi.load();
    if (res.ok) {
      setData(res.data);
      setError("");
    } else setError(res.error);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const people = useMemo(() => data?.people ?? [], [data]);
  const canEdit = data?.canEdit ?? false;
  const tree = useMemo(() => buildTree(people), [people]);
  const selected = people.find((p) => p.id === selectedId) ?? null;
  const departments = useMemo(() => Array.from(new Set(people.map((p) => p.department).filter(Boolean))).sort((a, b) => a.localeCompare(b, "de")), [people]);

  const run = async (optimistic: (d: TeamData) => TeamData, request: () => ReturnType<typeof teamApi.load>) => {
    const before = data;
    if (data) setData(optimistic(data));
    const res = await request();
    if (res.ok) {
      setData(res.data);
      setError("");
    } else {
      setError(res.error);
      if (before) setData(before);
    }
  };

  const reassign = (userId: string, parentId: string | null) => {
    const me = people.find((p) => p.id === userId);
    if (!me || me.reportsTo === parentId) return;
    if (wouldCycle(people, userId, parentId)) {
      setError("Das würde eine Schleife im Organigramm erzeugen.");
      return;
    }
    void run(
      (d) => ({ ...d, people: d.people.map((p) => (p.id === userId ? { ...p, reportsTo: parentId } : p)) }),
      () => teamApi.patch(userId, { reportsTo: parentId }),
    );
  };

  const moveProduct = (userId: string, from: string | null, to: string | null) => {
    if (from === to) return;
    const products = data?.products ?? [];
    void run(
      (d) => ({
        ...d,
        people: d.people.map((p) => {
          if (p.id !== userId) return p;
          let list = from ? p.products.filter((x) => x.productId !== from) : p.products;
          const target = to ? products.find((x) => x.id === to) : null;
          if (target && !list.some((x) => x.productId === target.id)) list = [...list, { productId: target.id, slug: target.slug, name: target.name, role: "Mitarbeit" }];
          return { ...p, products: list };
        }),
      }),
      () => teamApi.moveProduct(userId, from, to),
    );
  };

  const patchPerson = (userId: string, body: { reportsTo?: string | null; department?: string | null; position?: string | null }) => {
    void run(
      (d) => ({
        ...d,
        people: d.people.map((p) =>
          p.id === userId
            ? { ...p, ...(body.reportsTo !== undefined ? { reportsTo: body.reportsTo } : {}), ...(body.department !== undefined ? { department: body.department ?? "" } : {}), ...(body.position !== undefined ? { position: body.position ?? "" } : {}) }
            : p,
        ),
      }),
      () => teamApi.patch(userId, body),
    );
  };

  const endDrag = () => {
    setDrag(null);
    setOverKey(null);
  };

  const orgOver = (targetId: string | null): "ok" | "no" | null => {
    if (!drag || overKey !== (targetId ?? "root")) return null;
    if (targetId === drag.id) return "no";
    return wouldCycle(people, drag.id, targetId) ? "no" : "ok";
  };

  const dropOrg = (targetId: string | null) => {
    if (drag) reassign(drag.id, targetId);
    endDrag();
  };

  const renderBranch = (node: TreeNode<TeamPerson>): JSX.Element => (
    <li key={node.person.id}>
      <PersonNode
        p={node.person}
        selected={selectedId === node.person.id}
        canEdit={canEdit}
        dragging={drag?.id === node.person.id}
        over={orgOver(node.person.id)}
        badge={descendantCount(node)}
        onSelect={setSelectedId}
        onDragStart={(id, src) => setDrag({ id, src })}
        onDragEnd={endDrag}
        onOver={canEdit ? (id) => setOverKey(id) : undefined}
        onLeave={() => setOverKey(null)}
        onDropOn={canEdit ? (id) => dropOrg(id) : undefined}
      />
      {node.children.length > 0 && <ul>{node.children.map(renderBranch)}</ul>}
    </li>
  );

  const productColumns = useMemo(() => {
    const cols = (data?.products ?? []).map((pr) => ({ key: pr.id, title: pr.name, members: people.filter((p) => p.products.some((x) => x.productId === pr.id)) }));
    cols.push({ key: NONE, title: "Ohne Produkt", members: people.filter((p) => p.products.length === 0) });
    return cols;
  }, [data, people]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return people.filter((p) => (!dept || p.department === dept) && (!needle || `${p.name} ${p.position} ${p.department} ${p.email}`.toLowerCase().includes(needle)));
  }, [people, q, dept]);

  return (
    <div className={styles.wrap}>
      <div className={styles.head}>
        <div>
          <h1 className={styles.title}>Team &amp; Organisation</h1>
          <p className={styles.lead}>Wer macht was, wer berichtet an wen und wer arbeitet an welchem Produkt.</p>
        </div>
      </div>

      <div className={styles.toolbar}>
        <div className={styles.tabs} role="tablist">
          {([["org", "Organigramm"], ["products", "Nach Produkt"], ["directory", "Verzeichnis"]] as [View, string][]).map(([k, label]) => (
            <button key={k} type="button" role="tab" aria-selected={view === k} className={styles.tab} data-active={view === k} onClick={() => setView(k)}>{label}</button>
          ))}
        </div>
        {canEdit && view !== "directory" && <span className={styles.hint}>{view === "org" ? "Person auf eine andere ziehen, um die Zuordnung zu ändern. Auf «Tracebuild» ziehen für die oberste Ebene." : "Person in ein anderes Produkt ziehen, um sie zu verschieben."}</span>}
      </div>

      {error && <p className={styles.error}>{error}</p>}
      {!data && !error && <div className={styles.skeleton} />}

      {data && (
        <div className={styles.layout} data-panel={selected ? "true" : "false"}>
          <div className={styles.stage}>
            {view === "org" && (
              people.length === 0 ? <p className={styles.empty}>Noch keine Personen.</p> : (
                <ul className={styles.tree}>
                  <li>
                    <div
                      className={`${styles.node} ${styles.rootNode}`}
                      data-over={orgOver(null) ?? undefined}
                      onDragOver={canEdit ? (e) => { e.preventDefault(); setOverKey("root"); } : undefined}
                      onDragLeave={() => setOverKey(null)}
                      onDrop={canEdit ? (e) => { e.preventDefault(); dropOrg(null); } : undefined}
                    >
                      TRACEBUILD
                    </div>
                    <ul>{tree.map(renderBranch)}</ul>
                  </li>
                </ul>
              )
            )}

            {view === "products" && (
              <div className={styles.cols}>
                {productColumns.map((col) => (
                  <div
                    key={col.key}
                    className={styles.col}
                    data-over={!!drag && overKey === col.key}
                    onDragOver={canEdit ? (e) => { e.preventDefault(); setOverKey(col.key); } : undefined}
                    onDragLeave={() => setOverKey(null)}
                    onDrop={canEdit ? (e) => {
                      e.preventDefault();
                      if (drag) moveProduct(drag.id, drag.src, col.key === NONE ? null : col.key);
                      endDrag();
                    } : undefined}
                  >
                    <div className={styles.colHead}><span>{col.title}</span><span className={styles.colCount}>{col.members.length}</span></div>
                    {col.members.length === 0 && <div className={styles.colEmpty}>Niemand zugeordnet.</div>}
                    {col.members.map((p) => (
                      <PersonNode
                        key={p.id}
                        p={p}
                        selected={selectedId === p.id}
                        canEdit={canEdit}
                        dragging={drag?.id === p.id && drag.src === (col.key === NONE ? null : col.key)}
                        over={null}
                        src={col.key === NONE ? null : col.key}
                        onSelect={setSelectedId}
                        onDragStart={(id, src) => setDrag({ id, src })}
                        onDragEnd={endDrag}
                      />
                    ))}
                  </div>
                ))}
              </div>
            )}

            {view === "directory" && (
              <>
                <div className={styles.filters}>
                  <input className={styles.input} style={{ flex: 1, minWidth: 200 }} placeholder="Suchen nach Name, Funktion, Abteilung" value={q} onChange={(e) => setQ(e.target.value)} />
                  <select className={styles.input} value={dept} onChange={(e) => setDept(e.target.value)} aria-label="Abteilung">
                    <option value="">Alle Abteilungen</option>
                    {departments.map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
                {filtered.length === 0 ? <p className={styles.empty}>Keine Personen gefunden.</p> : (
                  <div className={styles.grid}>
                    {filtered.map((p) => (
                      <button key={p.id} type="button" className={styles.dirCard} data-selected={selectedId === p.id} onClick={() => setSelectedId(p.id)}>
                        <span className={styles.dirTop}>
                          <Avatar p={p} size={46} />
                          <span className={styles.nodeText}>
                            <div className={styles.nodeName}>{p.name}</div>
                            <div className={styles.nodeRole}>{p.position}{p.department ? ` · ${p.department}` : ""}</div>
                          </span>
                        </span>
                        {p.bio && <p className={styles.bio}>{p.bio}</p>}
                        {p.products.length > 0 && <span className={styles.chips}>{p.products.map((x) => <span key={x.productId} className={styles.chip}>{x.name}</span>)}</span>}
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>

          {selected && (
            <aside className={styles.panel}>
              <div className={styles.panelHead}>
                <Avatar p={selected} size={54} />
                <div>
                  <h2 className={styles.panelName}>{selected.name}</h2>
                  <div className={styles.panelSub}>{selected.email}</div>
                </div>
                <button type="button" className={styles.close} onClick={() => setSelectedId(null)} aria-label="Schliessen">×</button>
              </div>
              {selected.bio && <p className={styles.bio}>{selected.bio}</p>}
              <div className={styles.panelSub}>{lastSeenLabel(selected.lastSeenAt)}</div>

              <label className={styles.field}>Funktion
                {canEdit
                  ? <input key={`pos-${selected.id}-${selected.position}`} className={styles.input} defaultValue={selected.position} maxLength={60} onBlur={(e) => e.target.value.trim() !== selected.position && patchPerson(selected.id, { position: e.target.value })} />
                  : <span className={styles.static}>{selected.position}</span>}
              </label>
              <label className={styles.field}>Abteilung
                {canEdit
                  ? <>
                      <input key={`dep-${selected.id}-${selected.department}`} className={styles.input} list="team-departments" defaultValue={selected.department} maxLength={40} onBlur={(e) => e.target.value.trim() !== selected.department && patchPerson(selected.id, { department: e.target.value })} />
                      <datalist id="team-departments">{departments.map((d) => <option key={d} value={d} />)}</datalist>
                    </>
                  : <span className={styles.static}>{selected.department || "–"}</span>}
              </label>
              <label className={styles.field}>Berichtet an
                {canEdit ? (
                  <select className={styles.input} value={selected.reportsTo ?? ""} onChange={(e) => reassign(selected.id, e.target.value || null)}>
                    <option value="">Niemand (oberste Ebene)</option>
                    {people.filter((p) => p.id !== selected.id && !isDescendant(people, selected.id, p.id)).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                ) : <span className={styles.static}>{people.find((p) => p.id === selected.reportsTo)?.name ?? "–"}</span>}
              </label>
              <div className={styles.field}>Produkte
                {selected.products.length === 0 ? <span className={styles.static}>Keinem Produkt zugeordnet.</span> : (
                  <div className={styles.links}>
                    {selected.products.map((x) => <Link key={x.productId} href={`/portal/produkte/${x.slug}`} className={styles.link}>{x.name} · {x.role}</Link>)}
                  </div>
                )}
              </div>
              {selected.id !== data.meId && <Link href="/portal/kommunikation" className={styles.btn}>Nachricht schreiben</Link>}
            </aside>
          )}
        </div>
      )}
    </div>
  );
}
