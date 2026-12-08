"use client";

import { useState } from "react";
import { bodyLabel, parseGif } from "@/lib/comm/util";
import Avatar from "./Avatar";
import CommIcon from "./CommIcons";
import { conversationTitle, peerOf } from "./names";
import { presenceOf } from "./presence";
import type { Comm, LocalMessage } from "./useComm";
import c from "./comm.module.css";

type Props = { comm: Comm; msg: LocalMessage; onClose: () => void };

export default function ForwardDialog({ comm, msg, onClose }: Props) {
  const me = comm.me!;
  const [q, setQ] = useState("");
  const author = comm.teamMap.get(msg.senderId ?? "")?.name ?? "Unbekannt";
  const items = comm.convs
    .map((conv) => ({ conv, title: conversationTitle(conv, me.id, comm.teamMap), peer: peerOf(conv, me.id, comm.teamMap) }))
    .filter((x) => !q.trim() || x.title.toLowerCase().includes(q.trim().toLowerCase()));

  const go = async (id: string) => {
    onClose();
    await comm.send(id, { body: parseGif(msg.body) ? msg.body : `↪ Weitergeleitet von ${author}:\n${msg.body}`.slice(0, 4000) });
    comm.flash("Nachricht weitergeleitet.");
  };

  return (
    <div className={c.overlay} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={c.dialog} role="dialog" aria-modal="true" aria-label="Nachricht weiterleiten">
        <div className={c.dialogHead}>
          <h2>Weiterleiten an …</h2>
          <button type="button" className={c.iconBtn} onClick={onClose} aria-label="Schliessen">
            <CommIcon name="x" />
          </button>
        </div>
        <div className={c.forwardPreview}>{bodyLabel(msg.body)}</div>
        <label className={c.searchBox}>
          <CommIcon name="search" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chat suchen" autoFocus />
        </label>
        <ul className={c.people}>
          {items.length === 0 && <li className={c.hitNote}>Kein Chat gefunden.</li>}
          {items.map(({ conv, title, peer }) => (
            <li key={conv.id}>
              <button type="button" className={c.person} onClick={() => void go(conv.id)}>
                <Avatar member={peer} label={title} group={conv.kind === "group"} size={38} presence={peer ? presenceOf(peer, comm.online) : undefined} />
                <span className={c.personText}>
                  <span>{title}</span>
                  <small>{conv.kind === "group" ? `${conv.participants.length} Mitglieder` : peer?.position}</small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
