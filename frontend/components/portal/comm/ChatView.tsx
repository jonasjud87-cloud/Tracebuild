"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CommConversation, CommMember, CommPollInput } from "@/lib/comm/types";
import Avatar from "./Avatar";
import Composer, { type ComposerHandle } from "./Composer";
import CommIcon from "./CommIcons";
import MessageItem from "./MessageItem";
import ForwardDialog from "./ForwardDialog";
import PollDialog from "./PollDialog";
import { COMM_PICKER_EVENT, findCommand, parseAvailability, parseCommand, parsePollArgs, resolveMember, type CommUi, type CommandResult } from "./commands";
import { PRESENCE_LABEL, lastSeenLabel, presenceOf } from "./presence";
import { fmtDayLabel, sameDay } from "./format";
import { bodyLabel, parseGif } from "@/lib/comm/util";
import type { Comm, LocalMessage } from "./useComm";
import { conversationTitle, peerOf } from "./names";
import c from "./comm.module.css";

type Props = { comm: Comm; conv: CommConversation; ui: CommUi; onBack: () => void; onInfo: () => void; infoOpen: boolean };

export default function ChatView({ comm, conv, ui, onBack, onInfo, infoOpen }: Props) {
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
  const [forward, setForward] = useState<LocalMessage | null>(null);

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

  const presence = presenceOf(peer, comm.online);
  const names = useMemo(() => [...comm.team.map((m) => m.name), "alle"], [comm.team]);
  const pins = comm.pins[conv.id] ?? [];
  const lastPin = pins[pins.length - 1];

  const status = peer
    ? typingNames.length > 0
      ? "schreibt …"
      : presence === "offline"
        ? lastSeenLabel(peer.lastSeenAt)
        : PRESENCE_LABEL[presence]
    : typingNames.length > 0
      ? `${typingNames.join(", ")} ${typingNames.length > 1 ? "schreiben" : "schreibt"} …`
      : `${conv.participants.length} Mitglieder`;

  const runCommand = (raw: string): CommandResult => {
    const cmd = parseCommand(raw);
    if (!cmd) return "keep";
    const def = findCommand(cmd.name);
    if (!def) {
      comm.flash(`Unbekannter Befehl «/${cmd.name}». Mit /help siehst du alle Befehle.`);
      return "keep";
    }
    if (def.scope && conv.kind !== "group") {
      comm.flash("Dieser Befehl funktioniert nur in Gruppen.");
      return "keep";
    }
    if (def.scope === "group-admin" && !isAdmin) {
      comm.flash("Dafür brauchst du Admin-Rechte in dieser Gruppe.");
      return "keep";
    }
    const rest = cmd.rest;
    const needText = (format: string) => {
      comm.flash(`Format: ${format}`);
      return "keep" as const;
    };
    const sendText = (body: string) => {
      void comm.send(conv.id, { body, replyTo: reply?.id ?? null });
      setReply(null);
      stick.current = true;
      return "clear" as const;
    };
    switch (def.name) {
      case "poll": {
        if (!rest) {
          setPoll(true);
          return "clear";
        }
        const parsed = parsePollArgs(rest);
        if (!parsed.ok) {
          comm.flash(parsed.error);
          return "keep";
        }
        void comm.send(conv.id, { poll: parsed.poll, replyTo: reply?.id ?? null });
        setReply(null);
        stick.current = true;
        return "clear";
      }
      case "me":
        return rest ? sendText(`_${me.name} ${rest}_`) : needText("/me Text");
      case "shrug":
        return sendText(`${rest} ¯\\_(ツ)_/¯`.trim());
      case "gif":
      case "emoji":
        window.dispatchEvent(new CustomEvent(COMM_PICKER_EVENT, { detail: { tab: def.name, q: rest } }));
        return "clear";
      case "datum":
        return { text: new Intl.DateTimeFormat("de-CH", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date()) };
      case "zeit":
        return { text: new Intl.DateTimeFormat("de-CH", { hour: "2-digit", minute: "2-digit" }).format(new Date()) + " Uhr" };
      case "mute":
      case "unmute":
        void comm.patchConv(conv.id, { action: "mute", value: def.name === "mute" }).then((ok) => ok && comm.flash(def.name === "mute" ? "Chat stummgeschaltet." : "Stummschaltung aufgehoben."));
        return "clear";
      case "pin":
      case "unpin":
        void comm.patchConv(conv.id, { action: "pin", value: def.name === "pin" }).then((ok) => ok && comm.flash(def.name === "pin" ? "Chat angeheftet." : "Anheftung gelöst."));
        return "clear";
      case "info":
        ui.toggleInfo();
        return "clear";
      case "angeheftet":
        ui.toggleInfo(true);
        return "clear";
      case "rename":
        if (!rest) return needText("/rename Neuer Name");
        void comm.patchConv(conv.id, { action: "rename", title: rest });
        return "clear";
      case "beschreibung":
        if (!rest) return needText("/beschreibung Text");
        void comm.patchConv(conv.id, { action: "rename", title: conv.title ?? "Gruppe", description: rest });
        return "clear";
      case "add":
      case "remove": {
        const found = resolveMember(rest, comm.team, me.id);
        if (!found.ok) {
          comm.flash(found.error);
          return "keep";
        }
        const inGroup = conv.participants.some((x) => x.id === found.member.id);
        if (def.name === "add" && inGroup) {
          comm.flash(`${found.member.name} ist bereits in der Gruppe.`);
          return "keep";
        }
        if (def.name === "remove" && !inGroup) {
          comm.flash(`${found.member.name} ist nicht in der Gruppe.`);
          return "keep";
        }
        void comm.patchConv(conv.id, def.name === "add" ? { action: "add", userIds: [found.member.id] } : { action: "remove", userId: found.member.id });
        return "clear";
      }
      case "leave":
        void comm.patchConv(conv.id, { action: "leave" });
        return "clear";
      case "dm": {
        const found = resolveMember(rest, comm.team, me.id);
        if (!found.ok) {
          comm.flash(found.error);
          return "keep";
        }
        void comm.startDm(found.member.id);
        return "clear";
      }
      case "neu":
        ui.openNew("dm");
        return "clear";
      case "gruppe":
        ui.openNew("group", rest);
        return "clear";
      case "suche":
        if (!rest) return needText("/suche Text");
        ui.search(rest);
        return "clear";
      case "gespeichert":
        ui.openSaved();
        return "clear";
      case "gelesen":
        void comm.markAllRead();
        return "clear";
      case "help":
        ui.openHelp();
        return "clear";
      case "status": {
        const a = parseAvailability(rest);
        if (!a) return needText("/status verfügbar | beschäftigt | abwesend");
        void comm.saveProfile({ availability: a }).then((ok) => ok && comm.flash("Status gesetzt."));
        return "clear";
      }
      case "profil":
        ui.openProfile(me.id);
        return "clear";
      default:
        return "keep";
    }
  };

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
        <button type="button" className={c.headMain} onClick={() => (peer ? ui.openProfile(peer.id) : onInfo())} aria-label="Profil öffnen">
          <Avatar member={peer} label={title} group={conv.kind === "group"} size={42} presence={peer ? presence : undefined} />
          <span className={c.chatTitle}>
            <h2>
              {title}
              {peer && <em className={c.roleChip} data-admin={peer.isAdmin ? "true" : "false"}>{peer.position}</em>}
            </h2>
            <span data-live={typingNames.length > 0 || (peer && presence !== "offline") ? "true" : "false"}>{status}</span>
          </span>
        </button>
        <button type="button" className={c.iconBtn} onClick={ui.openHelp} aria-label="Befehle" title="Befehle (/)">
          <CommIcon name="slash" />
        </button>
        <button type="button" className={c.iconBtn} data-active={infoOpen ? "true" : "false"} onClick={onInfo} aria-label="Details" title="Details">
          <CommIcon name={conv.kind === "group" ? "users" : "info"} />
        </button>
      </header>

      {lastPin && (
        <button type="button" className={c.pinBanner} onClick={() => jump(lastPin.id)}>
          <CommIcon name="pin" />
          <span className={c.pinText}>
            <strong>{pins.length > 1 ? `Angeheftet (${pins.length})` : "Angeheftet"}</strong>
            <span>{bodyLabel(lastPin.body) || (lastPin.poll ? `Abstimmung: ${lastPin.poll.question}` : "Anhang")}</span>
          </span>
          {pins.length > 1 && (
            <span className={c.pinAll} onClick={(e) => { e.stopPropagation(); ui.toggleInfo(true); }} role="button" tabIndex={0}>
              Alle
            </span>
          )}
        </button>
      )}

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
                onPin={(x, v) => void comm.pinMessage(x, v)}
                onStar={(x, v) => void comm.starMessage(x, v)}
                onForward={setForward}
                onProfile={ui.openProfile}
                names={names}
                online={comm.online}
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
        conv={conv}
        meId={me.id}
        draft={drafts.current[conv.id] ?? ""}
        team={comm.team}
        teamMap={comm.teamMap}
        onCommand={runCommand}
        onHelp={ui.openHelp}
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
        onEditLast={() => {
          const last = [...messages].reverse().find((m) => m.senderId === me.id && m.kind === "text" && !m.deletedAt && !m.status && !parseGif(m.body));
          if (last) {
            setReply(null);
            setEditing(last);
          }
        }}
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
      {forward && <ForwardDialog comm={comm} msg={forward} onClose={() => setForward(null)} />}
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
