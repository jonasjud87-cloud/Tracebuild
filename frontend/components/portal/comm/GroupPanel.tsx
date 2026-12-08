"use client";

import { useMemo, useState } from "react";
import type { CommConversation } from "@/lib/comm/types";
import { bodyLabel } from "@/lib/comm/util";
import Avatar from "./Avatar";
import CommIcon from "./CommIcons";
import { conversationTitle, peerOf } from "./names";
import { PRESENCE_LABEL, lastSeenLabel, presenceOf } from "./presence";
import { fmtSize } from "./format";
import type { CommUi } from "./commands";
import type { Comm } from "./useComm";
import c from "./comm.module.css";

type Props = { comm: Comm; conv: CommConversation; ui: CommUi; onClose: () => void };

export default function GroupPanel({ comm, conv, ui, onClose }: Props) {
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
  const pins = comm.pins[conv.id] ?? [];
  const media = useMemo(() => (comm.threads[conv.id]?.messages ?? []).flatMap((m) => (m.deletedAt || m.status ? [] : m.attachments)), [comm.threads, conv.id]);
  const images = media.filter((a) => a.mime.startsWith("image/") && a.mime !== "image/svg+xml");
  const docs = media.filter((a) => !images.includes(a));
  const peerPresence = presenceOf(peer, comm.online);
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
        <Avatar member={peer} label={title} group={isGroup} size={72} presence={peer ? peerPresence : undefined} />
        {!editing ? (
          <>
            <h4>{title}</h4>
            {peer && (
              <>
                <span className={c.roleBadge} data-admin={peer.isAdmin ? "true" : "false"}>{peer.position}</span>
                <span className={c.statusLine} data-presence={peerPresence}>
                  <i />
                  {peerPresence === "offline" ? lastSeenLabel(peer.lastSeenAt) : PRESENCE_LABEL[peerPresence]}
                </span>
                <p className={c.panelSub}>{peer.bio || "Noch keine Beschreibung."}</p>
                <p className={c.panelSub}>{peer.email}</p>
                <button type="button" className={c.linkBtn} onClick={() => ui.openProfile(peer.id)}>
                  Profil öffnen
                </button>
              </>
            )}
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
                <button type="button" className={c.avatarBtn} onClick={() => member && ui.openProfile(id)} aria-label="Profil öffnen">
                  <Avatar member={member} label={member?.name ?? "?"} size={36} presence={presenceOf(member, comm.online)} />
                </button>
                <span className={c.personText}>
                  <span>
                    {member?.name ?? "Ehemalige:r"}
                    {id === me.id && " (Du)"}
                  </span>
                  <small>
                    {member?.position ?? "Mitglied"}
                    {role === "admin" ? " · Gruppen-Admin" : ""}
                  </small>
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

      {pins.length > 0 && (
        <div className={c.panelSection}>
          <div className={c.panelSectionHead}>
            <span>Angeheftet ({pins.length})</span>
          </div>
          <ul className={c.pinList}>
            {pins.map((m) => (
              <li key={m.id}>
                <button type="button" onClick={() => { const el = document.getElementById(`m-${m.id}`); if (el) el.scrollIntoView({ block: "center", behavior: "smooth" }); else comm.flash("Die Nachricht ist noch nicht geladen."); }}>
                  <strong>{comm.teamMap.get(m.senderId ?? "")?.name ?? "?"}</strong>
                  <span>{bodyLabel(m.body) || (m.poll ? `Abstimmung: ${m.poll.question}` : "Anhang")}</span>
                </button>
                <button type="button" className={c.linkBtn} onClick={() => void comm.pinMessage(m, false)}>
                  Lösen
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {(images.length > 0 || docs.length > 0) && (
        <div className={c.panelSection}>
          <div className={c.panelSectionHead}>
            <span>Medien und Dateien</span>
          </div>
          {images.length > 0 && (
            <div className={c.mediaGrid}>
              {images.slice(-9).reverse().map((a) => (
                <a key={a.id} href={`/api/portal/comm/files/${a.id}`} target="_blank" rel="noopener noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/portal/comm/files/${a.id}`} alt={a.name} loading="lazy" />
                </a>
              ))}
            </div>
          )}
          <ul className={c.docList}>
            {docs.slice(-8).reverse().map((a) => (
              <li key={a.id}>
                <a href={`/api/portal/comm/files/${a.id}?download=1`} download>
                  <CommIcon name="file" />
                  <span>{a.name}</span>
                  <small>{fmtSize(a.size)}</small>
                </a>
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
