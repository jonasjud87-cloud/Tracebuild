"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CommConversation, CommMember, CommPollInput } from "@/lib/comm/types";
import Avatar from "./Avatar";
import Composer, { type ComposerHandle } from "./Composer";
import CommIcon from "./CommIcons";
import MessageItem from "./MessageItem";
import PollDialog from "./PollDialog";
import { fmtDayLabel, sameDay } from "./format";
import type { Comm, LocalMessage } from "./useComm";
import { conversationTitle, peerOf } from "./names";
import c from "./comm.module.css";

type Props = { comm: Comm; conv: CommConversation; onBack: () => void; onInfo: () => void; infoOpen: boolean };

export default function ChatView({ comm, conv, onBack, onInfo, infoOpen }: Props) {
  const me = comm.me as CommMember;
  const thread = comm.threads[conv.id];
  const messages = useMemo(() => thread?.messages ?? [], [thread]);
  const listRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<ComposerHandle>(null);
  const drafts = useRef<Record<string, string>>({});
  const stick = useRef(true);
  const prevHeight = useRef(0);
  const lastCount = useRef(0);
  const lastId = useRef("");
  const [reply, setReply] = useState<LocalMessage | null>(null);
  const [editing, setEditing] = useState<LocalMessage | null>(null);
  const [poll, setPoll] = useState(false);
  const [drag, setDrag] = useState(false);
  const [lightbox, setLightbox] = useState<{ src: string; name: string } | null>(null);
  const [highlight, setHighlight] = useState("");
  const [fresh, setFresh] = useState(0);
  const [confirmDel, setConfirmDel] = useState<LocalMessage | null>(null);

  const peer = peerOf(conv, me.id, comm.teamMap);
  const title = conversationTitle(conv, me.id, comm.teamMap);
  const isAdmin = conv.myRole === "admin";
  const typingNames = Object.keys(comm.typing[conv.id] ?? {})
    .filter((u) => u !== me.id)
    .map((u) => comm.teamMap.get(u)?.name ?? "Jemand");

  useEffect(() => {
    setReply(null);
    setEditing(null);
    stick.current = true;
    lastCount.current = 0;
    lastId.current = "";
    setFresh(0);
  }, [conv.id]);

  const toBottom = useCallback((smooth = false) => {
    const el = listRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: smooth ? "smooth" : "auto" });
  }, []);

  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const last = messages[messages.length - 1];
    const grewAtEnd = last && last.id !== lastId.current;
    if (prevHeight.current && !grewAtEnd && messages.length > lastCount.current && !stick.current) {
      el.scrollTop += el.scrollHeight - prevHeight.current;
    } else if (grewAtEnd) {
      if (stick.current || last.senderId === me.id) {
        toBottom();
        setFresh(0);
      } else if (lastCount.current > 0) {
        setFresh((n) => n + 1);
      }
    }
    prevHeight.current = el.scrollHeight;
    lastCount.current = messages.length;
    lastId.current = last?.id ?? "";
  }, [messages, me.id, toBottom]);

  useEffect(() => {
    if (thread?.loaded) toBottom();
  }, [thread?.loaded, conv.id, toBottom]);

  const onScroll = () => {
    const el = listRef.current;
    if (!el) return;
    stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    if (stick.current) setFresh(0);
    if (el.scrollTop < 60 && thread?.hasMore && !thread.loading) {
      prevHeight.current = el.scrollHeight;
      void comm.loadOlder(conv.id);
    }
  };

  const jump = (id: string) => {
    const el = document.getElementById(`m-${id}`);
    if (!el) {
      comm.flash("Die ursprüngliche Nachricht ist noch nicht geladen.");
      return;
    }
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    setHighlight(id);
    window.setTimeout(() => setHighlight(""), 1600);
  };

  const sendPoll = (input: CommPollInput) => {
    setPoll(false);
    void comm.send(conv.id, { poll: input, replyTo: reply?.id ?? null });
    setReply(null);
  };

  const status = peer
    ? typingNames.length > 0
      ? "schreibt …"
      : comm.online.has(peer.id)
        ? "online"
        : "offline"
    : typingNames.length > 0
      ? `${typingNames.join(", ")} ${typingNames.length > 1 ? "schreiben" : "schreibt"} …`
      : `${conv.participants.length} Mitglieder`;

  return (
    <section
      className={c.chat}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) {
          e.preventDefault();
          setDrag(true);
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDrag(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        composerRef.current?.addFiles(Array.from(e.dataTransfer.files));
      }}
    >
      <header className={c.chatHead}>
        <button type="button" className={`${c.iconBtn} ${c.backBtn}`} onClick={onBack} aria-label="Zurück">
          <CommIcon name="back" />
        </button>
        <Avatar member={peer} label={title} group={conv.kind === "group"} size={42} online={peer ? comm.online.has(peer.id) : undefined} />
        <div className={c.chatTitle}>
          <h2>{title}</h2>
          <span data-live={typingNames.length > 0 || (peer && comm.online.has(peer.id)) ? "true" : "false"}>{status}</span>
        </div>
        <button type="button" className={c.iconBtn} data-active={infoOpen ? "true" : "false"} onClick={onInfo} aria-label="Details" title="Details">
          <CommIcon name={conv.kind === "group" ? "users" : "info"} />
        </button>
      </header>

      <div className={c.messages} ref={listRef} onScroll={onScroll}>
        {thread?.hasMore && (
          <button type="button" className={c.olderBtn} onClick={() => { prevHeight.current = listRef.current?.scrollHeight ?? 0; void comm.loadOlder(conv.id); }}>
            {thread.loading ? "Lädt …" : "Ältere Nachrichten laden"}
          </button>
        )}
        {!thread?.loaded && <div className={c.centerNote}>Nachrichten werden geladen …</div>}
        {thread?.loaded && messages.length === 0 && (
          <div className={c.centerNote}>
            <CommIcon name="chat" className={c.emptyIcon} />
            <p>Noch keine Nachrichten. Schreib die erste.</p>
          </div>
        )}
        {messages.map((m, i) => {
          const prev = messages[i - 1];
          const newDay = !prev || !sameDay(prev.createdAt, m.createdAt);
          const showHead = newDay || !prev || prev.senderId !== m.senderId || prev.kind === "system" || Date.parse(m.createdAt) - Date.parse(prev.createdAt) > 5 * 60_000;
          return (
            <div key={m.id}>
              {newDay && (
                <div className={c.daySep}>
                  <span>{fmtDayLabel(m.createdAt)}</span>
                </div>
              )}
              <MessageItem
                msg={m}
                me={me}
                teamMap={comm.teamMap}
                isGroup={conv.kind === "group"}
                isAdmin={isAdmin}
                showHead={showHead}
                highlighted={highlight === m.id}
                onReply={(x) => { setEditing(null); setReply(x); composerRef.current?.focus(); }}
                onEdit={(x) => { setReply(null); setEditing(x); }}
                onDelete={setConfirmDel}
                onReact={(x, e) => void comm.react(x, e)}
                onVote={(x, ids) => void comm.vote(x, ids)}
                onClosePoll={(x) => void comm.closePoll(x)}
                onJump={jump}
                onImage={(src, name) => setLightbox({ src, name })}
                onCopy={(t) => void navigator.clipboard?.writeText(t).then(() => comm.flash("Kopiert."))}
              />
            </div>
          );
        })}
        {typingNames.length > 0 && (
          <div className={c.typing}>
            <span className={c.dots}>
              <i />
              <i />
              <i />
            </span>
          </div>
        )}
        {fresh > 0 && (
          <button type="button" className={c.freshBtn} onClick={() => { toBottom(true); setFresh(0); }}>
            <CommIcon name="down" />
            {fresh === 1 ? "1 neue Nachricht" : `${fresh} neue Nachrichten`}
          </button>
        )}
      </div>

      <Composer
        key={conv.id}
        ref={composerRef}
        convId={conv.id}
        draft={drafts.current[conv.id] ?? ""}
        teamMap={comm.teamMap}
        replyTo={reply}
        editing={editing}
        onDraft={(t) => { drafts.current[conv.id] = t; }}
        onCancel={() => { setReply(null); setEditing(null); }}
        onSend={(input, files) => {
          const rp = reply ? { id: reply.id, senderId: reply.senderId, body: reply.body.slice(0, 140), deleted: false } : null;
          void comm.send(conv.id, input, { localFiles: files, replyPreview: rp });
          setReply(null);
          stick.current = true;
        }}
        onSaveEdit={async (t) => (editing ? comm.edit(editing, t) : false)}
        onPoll={() => setPoll(true)}
        onTyping={() => comm.announceTyping(conv.id)}
        upload={(files) => comm.uploadFiles(conv.id, files)}
        notify={comm.flash}
      />

      {drag && (
        <div className={c.dropHint}>
          <CommIcon name="clip" />
          <span>Dateien hier ablegen zum Senden</span>
        </div>
      )}
      {poll && <PollDialog onClose={() => setPoll(false)} onCreate={sendPoll} />}
      {lightbox && (
        <div className={c.lightbox} onClick={() => setLightbox(null)} role="dialog" aria-modal="true" aria-label={lightbox.name}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={lightbox.src} alt={lightbox.name} onClick={(e) => e.stopPropagation()} />
          <a href={`${lightbox.src}?download=1`} className={c.lightDl} onClick={(e) => e.stopPropagation()}>
            <CommIcon name="download" /> Herunterladen
          </a>
          <button type="button" className={c.lightClose} onClick={() => setLightbox(null)} aria-label="Schliessen">
            <CommIcon name="x" />
          </button>
        </div>
      )}
      {confirmDel && (
        <div className={c.overlay} onMouseDown={(e) => e.target === e.currentTarget && setConfirmDel(null)}>
          <div className={c.dialog} data-small="true" role="alertdialog" aria-modal="true" aria-label="Nachricht löschen">
            <div className={c.dialogHead}>
              <h2>Nachricht löschen?</h2>
            </div>
            <p className={c.dialogText}>Die Nachricht wird für alle im Chat gelöscht. Das lässt sich nicht rückgängig machen.</p>
            <div className={c.dialogFoot}>
              <button type="button" className={c.ghostBtn} onClick={() => setConfirmDel(null)}>
                Abbrechen
              </button>
              <button type="button" className={c.dangerBtn} onClick={() => { void comm.remove(confirmDel); setConfirmDel(null); }}>
                Löschen
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
