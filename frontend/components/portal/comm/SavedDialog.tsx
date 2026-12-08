"use client";

import { useEffect, useState } from "react";
import type { CommMessage } from "@/lib/comm/types";
import { bodyLabel } from "@/lib/comm/util";
import { commApi } from "./api";
import CommIcon from "./CommIcons";
import { fmtListTime } from "./format";
import { conversationTitle } from "./names";
import type { Comm } from "./useComm";
import c from "./comm.module.css";

type Props = { comm: Comm; onClose: () => void; onOpen: (conversationId: string) => void };

export default function SavedDialog({ comm, onClose, onOpen }: Props) {
  const me = comm.me!;
  const [items, setItems] = useState<CommMessage[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    void commApi.starred().then((res) => {
      if (!alive) return;
      if (res.ok) setItems(res.data);
      else setError(res.error);
    });
    return () => {
      alive = false;
    };
  }, []);

  const unstar = async (m: CommMessage) => {
    setItems((cur) => (cur ?? []).filter((x) => x.id !== m.id));
    await commApi.star(m.id, false);
  };

  return (
    <div className={c.overlay} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={c.dialog} data-wide="true" role="dialog" aria-modal="true" aria-label="Gespeicherte Nachrichten">
        <div className={c.dialogHead}>
          <h2>Gespeichert</h2>
          <button type="button" className={c.iconBtn} onClick={onClose} aria-label="Schliessen">
            <CommIcon name="x" />
          </button>
        </div>
        {error && <p className={c.error}>{error}</p>}
        {!items && !error && <p className={c.hitNote}>Lädt …</p>}
        {items && items.length === 0 && <p className={c.hitNote}>Noch nichts gespeichert. Fahre über eine Nachricht und klicke auf den Stern.</p>}
        <ul className={c.savedList}>
          {(items ?? []).map((m) => {
            const conv = comm.convs.find((x) => x.id === m.conversationId);
            return (
              <li key={m.id}>
                <button type="button" onClick={() => { onOpen(m.conversationId); onClose(); }}>
                  <span className={c.hitTitle}>
                    {conv ? conversationTitle(conv, me.id, comm.teamMap) : "Chat"}
                    <time>{fmtListTime(m.createdAt)}</time>
                  </span>
                  <span className={c.hitBody}>
                    <b>{m.senderId === me.id ? "Du" : comm.teamMap.get(m.senderId ?? "")?.name ?? "?"}:</b> {bodyLabel(m.body) || (m.poll ? `Abstimmung: ${m.poll.question}` : "Anhang")}
                  </span>
                </button>
                <button type="button" className={c.iconBtn} onClick={() => void unstar(m)} aria-label="Entfernen" title="Aus Gespeichert entfernen">
                  <CommIcon name="x" />
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
