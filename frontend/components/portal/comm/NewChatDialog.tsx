"use client";

import { useMemo, useState } from "react";
import Avatar from "./Avatar";
import CommIcon from "./CommIcons";
import { presenceOf } from "./presence";
import type { Comm } from "./useComm";
import c from "./comm.module.css";

type Props = { comm: Comm; initialTab?: "dm" | "group"; initialTitle?: string; onClose: () => void };

export default function NewChatDialog({ comm, initialTab = "dm", initialTitle = "", onClose }: Props) {
  const me = comm.me!;
  const [tab, setTab] = useState<"dm" | "group">(initialTab);
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [title, setTitle] = useState(initialTitle);
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const people = useMemo(
    () => comm.team.filter((m) => m.id !== me.id && (!q.trim() || m.name.toLowerCase().includes(q.trim().toLowerCase()) || m.email.toLowerCase().includes(q.trim().toLowerCase()))),
    [comm.team, me.id, q],
  );

  const toggle = (id: string) =>
    setPicked((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const startDm = async (id: string) => {
    setBusy(true);
    const res = await comm.startDm(id);
    setBusy(false);
    if (res) onClose();
  };

  const createGroup = async () => {
    if (!title.trim()) return setError("Bitte einen Gruppennamen eingeben.");
    if (picked.size < 1) return setError("Mindestens eine Person auswählen.");
    setBusy(true);
    const res = await comm.startGroup({ title: title.trim(), description: description.trim() || undefined, memberIds: Array.from(picked) });
    setBusy(false);
    if (res) onClose();
  };

  return (
    <div className={c.overlay} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={c.dialog} role="dialog" aria-modal="true" aria-label="Neuer Chat">
        <div className={c.dialogHead}>
          <h2>Neuer Chat</h2>
          <button type="button" className={c.iconBtn} onClick={onClose} aria-label="Schliessen">
            <CommIcon name="x" />
          </button>
        </div>
        <div className={c.tabs}>
          <button type="button" data-active={tab === "dm" ? "true" : "false"} onClick={() => setTab("dm")}>
            Direktnachricht
          </button>
          <button type="button" data-active={tab === "group" ? "true" : "false"} onClick={() => setTab("group")}>
            Gruppe
          </button>
        </div>
        {tab === "group" && (
          <>
            <label className={c.field}>
              <span>Gruppenname</span>
              <input value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} placeholder="z. B. Produktentwicklung" autoFocus />
            </label>
            <label className={c.field}>
              <span>Beschreibung (optional)</span>
              <input value={description} maxLength={300} onChange={(e) => setDescription(e.target.value)} placeholder="Worum geht es in dieser Gruppe?" />
            </label>
          </>
        )}
        <label className={c.searchBox}>
          <CommIcon name="search" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Person suchen" autoFocus={tab === "dm"} />
        </label>
        <ul className={c.people}>
          {people.length === 0 && <li className={c.hitNote}>Keine Person gefunden. Neue Teammitglieder erscheinen, sobald sie Hub-Zugang haben.</li>}
          {people.map((m) => (
            <li key={m.id}>
              <button type="button" className={c.person} disabled={busy} data-picked={picked.has(m.id) ? "true" : "false"} onClick={() => (tab === "dm" ? void startDm(m.id) : toggle(m.id))}>
                <Avatar member={m} size={38} presence={presenceOf(m, comm.online)} />
                <span className={c.personText}>
                  <span>{m.name}</span>
                  <small>{m.position} · {m.email}</small>
                </span>
                {tab === "group" && <span className={c.checkbox}>{picked.has(m.id) && <CommIcon name="check" />}</span>}
              </button>
            </li>
          ))}
        </ul>
        {error && <p className={c.error}>{error}</p>}
        {tab === "group" && (
          <div className={c.dialogFoot}>
            <span className={c.hint}>{picked.size === 0 ? "Niemand ausgewählt" : `${picked.size} ausgewählt`}</span>
            <button type="button" className={c.primaryBtn} disabled={busy} onClick={() => void createGroup()}>
              Gruppe erstellen
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
