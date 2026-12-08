"use client";

import { useEffect, useMemo, useState } from "react";
import type { CommSearchHit } from "@/lib/comm/types";
import { commApi } from "./api";
import Avatar from "./Avatar";
import CommIcon from "./CommIcons";
import { fmtListTime } from "./format";
import { conversationTitle, peerOf } from "./names";
import { PRESENCE_LABEL, presenceOf } from "./presence";
import type { CommUi } from "./commands";
import { notificationsSupported, readPrefs, writePrefs } from "./notify-prefs";
import type { Comm } from "./useComm";
import c from "./comm.module.css";

type Filter = "all" | "unread" | "groups";

type Props = { comm: Comm; ui: CommUi; searchSeed: { q: string; n: number } | null; onOpen: (id: string) => void; onNew: () => void };

export default function ConversationList({ comm, ui, searchSeed, onOpen, onNew }: Props) {
  const me = comm.me!;
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [hits, setHits] = useState<CommSearchHit[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (searchSeed) setQuery(searchSeed.q);
  }, [searchSeed]);

  const [perm, setPerm] = useState<"default" | "granted" | "denied" | "off">("off");

  useEffect(() => {
    if (!notificationsSupported()) return;
    setPerm(readPrefs().dismissed && Notification.permission === "default" ? "off" : Notification.permission);
  }, []);

  const enableNotifications = async () => {
    const res = await Notification.requestPermission();
    setPerm(res);
    if (res === "granted") {
      writePrefs({ notify: true });
      comm.flash("Benachrichtigungen aktiviert.");
    }
  };

  const q = query.trim().toLowerCase();

  useEffect(() => {
    if (q.length < 2) {
      setHits([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    const t = setTimeout(async () => {
      const res = await commApi.search(query.trim());
      setHits(res.ok ? res.data : []);
      setSearching(false);
    }, 350);
    return () => clearTimeout(t);
  }, [q, query]);

  const items = useMemo(
    () =>
      comm.convs
        .map((conv) => ({ conv, title: conversationTitle(conv, me.id, comm.teamMap), peer: peerOf(conv, me.id, comm.teamMap) }))
        .filter(({ conv, title }) => {
          if (filter === "unread" && conv.unread === 0) return false;
          if (filter === "groups" && conv.kind !== "group") return false;
          return !q || title.toLowerCase().includes(q);
        }),
    [comm.convs, comm.teamMap, me.id, filter, q],
  );

  const totalUnread = comm.convs.filter((x) => !x.muted).reduce((s, x) => s + x.unread, 0);

  return (
    <aside className={c.list}>
      <div className={c.listHead}>
        <h1>Chats</h1>
        <div className={c.headActions}>
          <button type="button" className={c.iconBtn} onClick={ui.openSaved} aria-label="Gespeicherte Nachrichten" title="Gespeichert">
            <CommIcon name="star" />
          </button>
          <button type="button" className={c.iconBtn} onClick={ui.openHelp} aria-label="Befehle" title="Befehle">
            <CommIcon name="slash" />
          </button>
          <button type="button" className={c.newBtn} onClick={onNew} aria-label="Neuer Chat" title="Neuer Chat">
            <CommIcon name="plus" />
            <span>Neu</span>
          </button>
        </div>
      </div>
      <label className={c.searchBox}>
        <CommIcon name="search" />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Chats und Nachrichten suchen" />
        {query && (
          <button type="button" onClick={() => setQuery("")} aria-label="Suche löschen">
            <CommIcon name="x" />
          </button>
        )}
      </label>
      {(perm === "default" || perm === "denied") && (
        <div className={c.notifyBanner}>
          <CommIcon name="bell" />
          <span>
            {perm === "denied" ? "Benachrichtigungen sind im Browser blockiert. Erlaube sie in den Website-Einstellungen." : "Bei neuen Nachrichten benachrichtigen, auch wenn der Hub im Hintergrund ist."}
          </span>
          {perm === "default" ? (
            <>
              <button type="button" className={c.notifyOn} onClick={() => void enableNotifications()}>
                Aktivieren
              </button>
              <button type="button" className={c.iconBtn} aria-label="Ausblenden" onClick={() => { writePrefs({ dismissed: true }); setPerm("off"); }}>
                <CommIcon name="x" />
              </button>
            </>
          ) : (
            <button type="button" className={c.iconBtn} aria-label="Ausblenden" onClick={() => setPerm("off")}>
              <CommIcon name="x" />
            </button>
          )}
        </div>
      )}
      <div className={c.filters} role="tablist">
        {(
          [
            ["all", "Alle"],
            ["unread", totalUnread > 0 ? `Ungelesen (${totalUnread})` : "Ungelesen"],
            ["groups", "Gruppen"],
          ] as [Filter, string][]
        ).map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={filter === k} data-active={filter === k ? "true" : "false"} onClick={() => setFilter(k)}>
            {label}
          </button>
        ))}
      </div>

      <div className={c.listScroll}>
        {items.length === 0 && !q && (
          <div className={c.listEmpty}>
            <CommIcon name="chat" className={c.emptyIcon} />
            <p>{filter === "all" ? "Noch keine Chats. Starte einen neuen Chat oder eine Gruppe." : "Nichts gefunden."}</p>
            {filter === "all" && (
              <button type="button" className={c.primaryBtn} onClick={onNew}>
                Neuer Chat
              </button>
            )}
          </div>
        )}
        {items.map(({ conv, title, peer }) => (
          <button key={conv.id} type="button" className={c.item} data-active={comm.activeId === conv.id ? "true" : "false"} onClick={() => onOpen(conv.id)}>
            <Avatar member={peer} label={title} group={conv.kind === "group"} size={46} presence={peer ? presenceOf(peer, comm.online) : undefined} />
            <span className={c.itemBody}>
              <span className={c.itemTop}>
                <span className={c.itemTitle}>{title}</span>
                <span className={c.itemTime}>{fmtListTime(conv.lastMessageAt)}</span>
              </span>
              <span className={c.itemBottom}>
                <span className={c.itemPreview} data-unread={conv.unread > 0 ? "true" : "false"}>
                  {Object.keys(comm.typing[conv.id] ?? {}).length > 0 ? <em>schreibt …</em> : conv.lastMessagePreview || "Noch keine Nachrichten"}
                </span>
                <span className={c.itemFlags}>
                  {conv.muted && <CommIcon name="bellOff" className={c.flagIcon} />}
                  {conv.pinned && <CommIcon name="pin" className={c.flagIcon} />}
                  {conv.unread > 0 && (
                    <span className={c.unread} data-muted={conv.muted ? "true" : "false"}>
                      {conv.unread > 99 ? "99+" : conv.unread}
                    </span>
                  )}
                </span>
              </span>
            </span>
          </button>
        ))}

        {q.length >= 2 && (
          <div className={c.hits}>
            <div className={c.hitsHead}>Nachrichten</div>
            {searching && <div className={c.hitNote}>Suche läuft …</div>}
            {!searching && hits.length === 0 && <div className={c.hitNote}>Keine Nachrichten gefunden.</div>}
            {hits.map((h) => {
              const conv = comm.convs.find((x) => x.id === h.conversationId);
              if (!conv) return null;
              return (
                <button key={h.messageId} type="button" className={c.hit} onClick={() => { setQuery(""); onOpen(h.conversationId); }}>
                  <span className={c.hitTitle}>
                    {conversationTitle(conv, me.id, comm.teamMap)}
                    <time>{fmtListTime(h.createdAt)}</time>
                  </span>
                  <span className={c.hitBody}>
                    <b>{h.senderId === me.id ? "Du" : comm.teamMap.get(h.senderId ?? "")?.name ?? "?"}:</b> {h.body}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
      <button type="button" className={c.meRow} onClick={() => ui.openProfile(me.id)}>
        <Avatar member={me} size={36} presence={presenceOf(me, comm.online)} />
        <span className={c.meText}>
          <strong>{me.name}</strong>
          <small>
            {me.position} · {PRESENCE_LABEL[presenceOf(me, comm.online)]}
          </small>
        </span>
        <CommIcon name="edit" />
      </button>
    </aside>
  );
}
