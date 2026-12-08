"use client";

import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { COMM_MAX_BODY, COMM_MAX_FILE_BYTES, type CommAttachmentInput, type CommMember, type CommSendInput } from "@/lib/comm/types";
import CommIcon from "./CommIcons";
import { fmtSize } from "./format";
import type { LocalMessage } from "./useComm";
import c from "./comm.module.css";

const EMOJIS = ["😀", "😂", "🙂", "😉", "😍", "🤔", "😅", "😎", "🙌", "👏", "👍", "👎", "🙏", "💪", "🎉", "🔥", "❤️", "💡", "✅", "❌", "⚠️", "👀", "🚀", "☕", "📌", "📎", "📅", "⏰", "🏗️", "📐", "📊", "🤝"];

type Pending = { id: string; name: string; size: number; status: "uploading" | "done" | "error"; result?: CommAttachmentInput };

export type ComposerHandle = { addFiles: (files: File[]) => void; focus: () => void };

type Props = {
  convId: string;
  draft: string;
  teamMap: Map<string, CommMember>;
  replyTo: LocalMessage | null;
  editing: LocalMessage | null;
  onDraft: (text: string) => void;
  onCancel: () => void;
  onSend: (input: CommSendInput, files: CommAttachmentInput[]) => void;
  onSaveEdit: (text: string) => Promise<boolean>;
  onPoll: () => void;
  onTyping: () => void;
  upload: (files: File[]) => Promise<CommAttachmentInput[]>;
  notify: (msg: string) => void;
};

const Composer = forwardRef<ComposerHandle, Props>(function Composer(p, ref) {
  const [text, setText] = useState(p.draft);
  const [files, setFiles] = useState<Pending[]>([]);
  const [emoji, setEmoji] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (p.editing) {
      setText(p.editing.body);
      area.current?.focus();
    }
  }, [p.editing]);

  useEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [text]);

  useEffect(() => {
    if (!emoji) return;
    const off = (e: MouseEvent) => {
      if (picker.current && !picker.current.contains(e.target as Node)) setEmoji(false);
    };
    document.addEventListener("mousedown", off);
    return () => document.removeEventListener("mousedown", off);
  }, [emoji]);

  const addFiles = useCallback(
    (list: File[]) => {
      if (p.editing) return;
      const valid = list.filter((f) => {
        if (f.size > COMM_MAX_FILE_BYTES) {
          p.notify(`«${f.name}» ist grösser als 25 MB.`);
          return false;
        }
        return f.size > 0;
      });
      if (valid.length === 0) return;
      const entries: Pending[] = valid.map((f) => ({ id: crypto.randomUUID(), name: f.name, size: f.size, status: "uploading" }));
      setFiles((cur) => [...cur, ...entries].slice(0, 10));
      valid.forEach(async (f, i) => {
        const [res] = await p.upload([f]);
        setFiles((cur) => cur.map((x) => (x.id === entries[i].id ? (res ? { ...x, status: "done", result: res } : { ...x, status: "error" }) : x)));
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [p.editing, p.upload, p.notify],
  );

  useImperativeHandle(ref, () => ({ addFiles, focus: () => area.current?.focus() }), [addFiles]);

  const uploading = files.some((f) => f.status === "uploading");
  const ready = files.filter((f) => f.status === "done" && f.result).map((f) => f.result!);
  const canSend = !uploading && (p.editing ? text.trim().length > 0 : text.trim().length > 0 || ready.length > 0);

  const submit = async () => {
    if (!canSend) return;
    if (p.editing) {
      const ok = await p.onSaveEdit(text.trim());
      if (ok) {
        setText("");
        p.onCancel();
      }
      return;
    }
    p.onSend({ body: text.trim(), replyTo: p.replyTo?.id ?? null, attachments: ready }, ready);
    setText("");
    p.onDraft("");
    setFiles([]);
    setEmoji(false);
  };

  const insert = (e: string) => {
    const el = area.current;
    const start = el?.selectionStart ?? text.length;
    const end = el?.selectionEnd ?? text.length;
    const next = text.slice(0, start) + e + text.slice(end);
    setText(next);
    p.onDraft(next);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(start + e.length, start + e.length);
    });
  };

  return (
    <div className={c.composer}>
      {(p.replyTo || p.editing) && (
        <div className={c.context}>
          <CommIcon name={p.editing ? "edit" : "reply"} className={c.contextIcon} />
          <div className={c.contextText}>
            <strong>{p.editing ? "Nachricht bearbeiten" : `Antwort an ${p.teamMap.get(p.replyTo!.senderId ?? "")?.name ?? "Ehemalige:r"}`}</strong>
            <span>{(p.editing ?? p.replyTo)!.body || "Anhang"}</span>
          </div>
          <button type="button" className={c.iconBtn} onClick={() => { p.onCancel(); if (p.editing) setText(""); }} aria-label="Abbrechen">
            <CommIcon name="x" />
          </button>
        </div>
      )}
      {files.length > 0 && (
        <div className={c.pending}>
          {files.map((f) => (
            <span key={f.id} className={c.pendingChip} data-status={f.status}>
              <CommIcon name="file" />
              <span className={c.pendingName}>{f.name}</span>
              <span className={c.pendingSize}>{f.status === "uploading" ? "lädt …" : f.status === "error" ? "Fehler" : fmtSize(f.size)}</span>
              <button type="button" onClick={() => setFiles((cur) => cur.filter((x) => x.id !== f.id))} aria-label="Entfernen">
                <CommIcon name="x" />
              </button>
            </span>
          ))}
        </div>
      )}
      <div className={c.composerRow}>
        {!p.editing && (
          <>
            <button type="button" className={c.iconBtn} onClick={() => input.current?.click()} aria-label="Datei anhängen" title="Datei anhängen">
              <CommIcon name="clip" />
            </button>
            <input
              ref={input}
              type="file"
              multiple
              hidden
              onChange={(e) => {
                addFiles(Array.from(e.target.files ?? []));
                e.target.value = "";
              }}
            />
            <button type="button" className={c.iconBtn} onClick={p.onPoll} aria-label="Abstimmung erstellen" title="Abstimmung erstellen">
              <CommIcon name="poll" />
            </button>
          </>
        )}
        <div className={c.inputWrap}>
          <textarea
            ref={area}
            rows={1}
            value={text}
            maxLength={COMM_MAX_BODY}
            placeholder={p.editing ? "Nachricht bearbeiten …" : "Nachricht schreiben …"}
            onChange={(e) => {
              setText(e.target.value);
              p.onDraft(e.target.value);
              if (e.target.value) p.onTyping();
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void submit();
              } else if (e.key === "Escape" && (p.editing || p.replyTo)) {
                p.onCancel();
                if (p.editing) setText("");
              }
            }}
            onPaste={(e) => {
              const pasted = Array.from(e.clipboardData.files);
              if (pasted.length > 0) {
                e.preventDefault();
                addFiles(pasted);
              }
            }}
          />
          <div className={c.emojiWrap} ref={picker}>
            <button type="button" className={c.iconBtn} onClick={() => setEmoji((v) => !v)} aria-label="Emoji" title="Emoji">
              <CommIcon name="smile" />
            </button>
            {emoji && (
              <div className={c.emojiGrid}>
                {EMOJIS.map((e) => (
                  <button key={e} type="button" onClick={() => insert(e)}>
                    {e}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
        <button type="button" className={c.sendBtn} onClick={() => void submit()} disabled={!canSend} aria-label={p.editing ? "Speichern" : "Senden"}>
          <CommIcon name={p.editing ? "check" : "send"} />
        </button>
      </div>
    </div>
  );
});

export default Composer;
