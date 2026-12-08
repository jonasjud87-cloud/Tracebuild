"use client";

import { useMemo, useState } from "react";
import type { CommConversation } from "@/lib/comm/types";
import Avatar from "./Avatar";
import CommIcon from "./CommIcons";
import { conversationTitle, peerOf } from "./names";
import type { Comm } from "./useComm";
import c from "./comm.module.css";

type Props = { comm: Comm; conv: CommConversation; onClose: () => void };

export default function GroupPanel({ comm, conv, onClose }: Props) {
  const me = comm.me!;
  const isGroup = conv.kind === "group";
  const isAdmin = conv.myRole === "admin";
  const peer = peerOf(conv, me.id, comm.teamMap);
  const title = conversationTitle(conv, me.id, comm.teamMap);
  const [name, setName] = useState(conv.title ?? "");
  const [desc, setDesc] = useState(conv.description ?? "");
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [confirm, setConfirm] = useState<"leave" | null>(null);

  const members = useMemo(
    () =>
      conv.participants
        .map((p) => ({ ...p, member: comm.teamMap.get(p.id) }))
        .sort((a, b) => Number(b.role === "admin") - Number(a.role === "admin") || (a.member?.name ?? "").localeCompare(b.member?.name ?? "", "de")),
    [conv.participants, comm.teamMap],
  );
  const candidates = comm.team.filter((m) => !conv.participants.some((p) => p.id === m.id));

  const save = async () => {
    const ok = await comm.patchConv(conv.id, { action: "rename", title: name.trim(), description: desc.trim() });
    if (ok) setEditing(false);
  };

  const add = async () => {
    if (picked.size === 0) return;
    const ok = await comm.patchConv(conv.id, { action: "add", userIds: Array.from(picked) });
    if (ok) {
      setAdding(false);
      setPicked(new Set());
    }
  };

  return (
    <aside className={c.panel}>
      <div className={c.panelHead}>
        <h3>{isGroup ? "Gruppeninfo" : "Kontakt"}</h3>
        <button type="button" className={c.iconBtn} onClick={onClose} aria-label="Schliessen">
          <CommIcon name="x" />
        </button>
      </div>

      <div className={c.panelHero}>
        <Avatar member={peer} label={title} group={isGroup} size={72} online={peer ? comm.online.has(peer.id) : undefined} />
        {!editing ? (
          <>
            <h4>{title}</h4>
            {peer && <p className={c.panelSub}>{peer.email}</p>}
            {isGroup && conv.description && <p className={c.panelSub}>{conv.description}</p>}
            {isGroup && isAdmin && (
              <button type="button" className={c.linkBtn} onClick={() => setEditing(true)}>
                Name und Beschreibung ändern
              </button>
            )}
          </>
        ) : (
          <div className={c.panelEdit}>
            <input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="Gruppenname" />
            <input value={desc} maxLength={300} onChange={(e) => setDesc(e.target.value)} placeholder="Beschreibung" />
            <div className={c.dialogFoot}>
              <button type="button" className={c.ghostBtn} onClick={() => setEditing(false)}>
                Abbrechen
              </button>
              <button type="button" className={c.primaryBtn} onClick={() => void save()} disabled={!name.trim()}>
                Speichern
              </button>
            </div>
          </div>
        )}
      </div>

      <div className={c.panelToggles}>
        <button type="button" onClick={() => void comm.patchConv(conv.id, { action: "mute", value: !conv.muted })}>
          <CommIcon name="bellOff" />
          <span>{conv.muted ? "Stummschaltung aufheben" : "Stummschalten"}</span>
        </button>
        <button type="button" onClick={() => void comm.patchConv(conv.id, { action: "pin", value: !conv.pinned })}>
          <CommIcon name="pin" />
          <span>{conv.pinned ? "Nicht mehr anheften" : "Oben anheften"}</span>
        </button>
      </div>

      {isGroup && (
        <div className={c.panelSection}>
          <div className={c.panelSectionHead}>
            <span>{conv.participants.length} Mitglieder</span>
            {isAdmin && candidates.length > 0 && (
              <button type="button" className={c.linkBtn} onClick={() => setAdding((v) => !v)}>
                <CommIcon name="userPlus" /> Hinzufügen
              </button>
            )}
          </div>
          {adding && (
            <div className={c.addBox}>
              <ul className={c.people}>
                {candidates.map((m) => (
                  <li key={m.id}>
                    <button type="button" className={c.person} data-picked={picked.has(m.id) ? "true" : "false"} onClick={() => setPicked((cur) => { const n = new Set(cur); if (n.has(m.id)) n.delete(m.id); else n.add(m.id); return n; })}>
                      <Avatar member={m} size={32} />
                      <span className={c.personText}>
                        <span>{m.name}</span>
                      </span>
                      <span className={c.checkbox}>{picked.has(m.id) && <CommIcon name="check" />}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <button type="button" className={c.primaryBtn} disabled={picked.size === 0} onClick={() => void add()}>
                {picked.size > 0 ? `${picked.size} hinzufügen` : "Hinzufügen"}
              </button>
            </div>
          )}
          <ul className={c.memberList}>
            {members.map(({ id, role, member }) => (
              <li key={id} className={c.memberRow}>
                <Avatar member={member} label={member?.name ?? "?"} size={36} online={comm.online.has(id)} />
                <span className={c.personText}>
                  <span>
                    {member?.name ?? "Ehemalige:r"}
                    {id === me.id && " (Du)"}
                  </span>
                  <small>{role === "admin" ? "Admin" : "Mitglied"}</small>
                </span>
                {isAdmin && id !== me.id && (
                  <span className={c.memberActions}>
                    <button type="button" className={c.linkBtn} onClick={() => void comm.patchConv(conv.id, { action: "role", userId: id, role: role === "admin" ? "member" : "admin" })}>
                      {role === "admin" ? "Admin entziehen" : "Zum Admin"}
                    </button>
                    <button type="button" className={c.linkBtn} data-danger="true" onClick={() => void comm.patchConv(conv.id, { action: "remove", userId: id })}>
                      Entfernen
                    </button>
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {isGroup && (
        <div className={c.panelFoot}>
          {confirm === "leave" ? (
            <>
              <p>Gruppe wirklich verlassen?</p>
              <div className={c.dialogFoot}>
                <button type="button" className={c.ghostBtn} onClick={() => setConfirm(null)}>
                  Abbrechen
                </button>
                <button type="button" className={c.dangerBtn} onClick={() => { void comm.patchConv(conv.id, { action: "leave" }); onClose(); }}>
                  Verlassen
                </button>
              </div>
            </>
          ) : (
            <button type="button" className={c.dangerLink} onClick={() => setConfirm("leave")}>
              Gruppe verlassen
            </button>
          )}
        </div>
      )}
    </aside>
  );
}
