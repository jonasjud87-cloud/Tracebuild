"use client";

import { useEffect, useRef, useState } from "react";
import { COMM_EMOJIS, type CommMember } from "@/lib/comm/types";
import Avatar from "./Avatar";
import CommIcon from "./CommIcons";
import PollCard from "./PollCard";
import { fmtSize, fmtTime } from "./format";
import type { LocalMessage } from "./useComm";
import c from "./comm.module.css";

type Props = {
  msg: LocalMessage;
  me: CommMember;
  teamMap: Map<string, CommMember>;
  isGroup: boolean;
  isAdmin: boolean;
  showHead: boolean;
  highlighted: boolean;
  onReply: (m: LocalMessage) => void;
  onEdit: (m: LocalMessage) => void;
  onDelete: (m: LocalMessage) => void;
  onReact: (m: LocalMessage, emoji: string) => void;
  onVote: (m: LocalMessage, ids: string[]) => void;
  onClosePoll: (m: LocalMessage) => void;
  onJump: (id: string) => void;
  onImage: (src: string, name: string) => void;
  onCopy: (text: string) => void;
};

const isImage = (mime: string) => mime.startsWith("image/") && mime !== "image/svg+xml";

export default function MessageItem(p: Props) {
  const { msg, me, teamMap, isGroup, isAdmin, showHead } = p;
  const [picker, setPicker] = useState(false);
  const barRef = useRef<HTMLDivElement>(null);
  const own = msg.senderId === me.id;
  const sender = msg.senderId ? teamMap.get(msg.senderId) : undefined;
  const gone = msg.deletedAt !== null;

  useEffect(() => {
    if (!picker) return;
    const off = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) setPicker(false);
    };
    document.addEventListener("mousedown", off);
    return () => document.removeEventListener("mousedown", off);
  }, [picker]);

  if (msg.kind === "system") {
    return (
      <div className={c.system} id={`m-${msg.id}`}>
        <span>{msg.body}</span>
      </div>
    );
  }

  const canEdit = own && msg.kind === "text" && !gone && !msg.status;
  const canDelete = (own || isAdmin) && !gone && !msg.status;

  return (
    <div className={c.row} data-own={own ? "true" : "false"} data-head={showHead ? "true" : "false"} data-hl={p.highlighted ? "true" : "false"} id={`m-${msg.id}`}>
      {!own && isGroup && <div className={c.rowAvatar}>{showHead ? <Avatar member={sender} label={sender?.name ?? "?"} size={32} /> : <span style={{ width: 32 }} />}</div>}
      <div className={c.bubbleWrap}>
        {!own && isGroup && showHead && <span className={c.senderName} style={{ color: sender?.color }}>{sender?.name ?? "Ehemalige:r"}</span>}
        <div className={c.bubble} data-own={own ? "true" : "false"} data-gone={gone ? "true" : "false"} data-status={msg.status ?? "ok"}>
          {msg.replyTo && !gone && (
            <button type="button" className={c.quote} onClick={() => p.onJump(msg.replyTo!.id)}>
              <span className={c.quoteName}>{msg.replyTo.senderId ? teamMap.get(msg.replyTo.senderId)?.name ?? "Ehemalige:r" : "System"}</span>
              <span className={c.quoteText}>{msg.replyTo.deleted ? "Nachricht gelöscht" : msg.replyTo.body || "Anhang"}</span>
            </button>
          )}
          {gone ? (
            <span className={c.goneText}>Diese Nachricht wurde gelöscht.</span>
          ) : (
            <>
              {msg.kind === "poll" && <PollCard msg={msg} teamMap={teamMap} canClose={own || isAdmin} onVote={(ids) => p.onVote(msg, ids)} onClose={() => p.onClosePoll(msg)} />}
              {msg.attachments.length > 0 && (
                <div className={c.attachments}>
                  {msg.attachments.map((a) => {
                    const src = `/api/portal/comm/files/${a.id}`;
                    if (msg.status || a.id.startsWith("tmpf-")) {
                      return (
                        <div key={a.id} className={c.fileChip}>
                          <CommIcon name="file" className={c.fileIcon} />
                          <span className={c.fileName}>{a.name}</span>
                        </div>
                      );
                    }
                    return isImage(a.mime) ? (
                      <button key={a.id} type="button" className={c.imageThumb} onClick={() => p.onImage(src, a.name)}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={src} alt={a.name} loading="lazy" />
                      </button>
                    ) : (
                      <a key={a.id} href={`${src}?download=1`} className={c.fileChip} download>
                        <CommIcon name="file" className={c.fileIcon} />
                        <span className={c.fileText}>
                          <span className={c.fileName}>{a.name}</span>
                          <span className={c.fileSize}>{fmtSize(a.size)}</span>
                        </span>
                        <CommIcon name="download" className={c.fileDl} />
                      </a>
                    );
                  })}
                </div>
              )}
              {msg.kind === "text" && msg.body && <p className={c.text}>{msg.body}</p>}
            </>
          )}
          <span className={c.meta}>
            {msg.editedAt && !gone && <em>bearbeitet</em>}
            <time>{fmtTime(msg.createdAt)}</time>
            {own && !gone && <CommIcon name={msg.status === "sending" ? "check" : "checks"} className={c.tick} />}
          </span>
        </div>

        {msg.reactions.length > 0 && !gone && (
          <div className={c.reactions}>
            {msg.reactions.map((r) => (
              <button
                key={r.emoji}
                type="button"
                className={c.reaction}
                data-mine={r.userIds.includes(me.id) ? "true" : "false"}
                onClick={() => p.onReact(msg, r.emoji)}
                title={r.userIds.map((u) => teamMap.get(u)?.name ?? "?").join(", ")}
              >
                <span>{r.emoji}</span>
                <span>{r.userIds.length}</span>
              </button>
            ))}
          </div>
        )}

        {msg.status === "failed" && (
          <button type="button" className={c.retry} onClick={msg.retry}>
            Senden fehlgeschlagen. Erneut versuchen
          </button>
        )}

        {!gone && !msg.status && (
          <div className={c.actions} ref={barRef} data-open={picker ? "true" : "false"}>
            <button type="button" className={c.actionBtn} onClick={() => setPicker((v) => !v)} aria-label="Reagieren" title="Reagieren">
              <CommIcon name="smile" />
            </button>
            <button type="button" className={c.actionBtn} onClick={() => p.onReply(msg)} aria-label="Antworten" title="Antworten">
              <CommIcon name="reply" />
            </button>
            {msg.kind === "text" && msg.body && (
              <button type="button" className={c.actionBtn} onClick={() => p.onCopy(msg.body)} aria-label="Kopieren" title="Kopieren">
                <CommIcon name="copy" />
              </button>
            )}
            {canEdit && (
              <button type="button" className={c.actionBtn} onClick={() => p.onEdit(msg)} aria-label="Bearbeiten" title="Bearbeiten">
                <CommIcon name="edit" />
              </button>
            )}
            {canDelete && (
              <button type="button" className={c.actionBtn} data-danger="true" onClick={() => p.onDelete(msg)} aria-label="Löschen" title="Löschen">
                <CommIcon name="trash" />
              </button>
            )}
            {picker && (
              <div className={c.emojiPop}>
                {COMM_EMOJIS.map((e) => (
                  <button
                    key={e}
                    type="button"
                    onClick={() => {
                      p.onReact(msg, e);
                      setPicker(false);
                    }}
                  >
                    {e}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
