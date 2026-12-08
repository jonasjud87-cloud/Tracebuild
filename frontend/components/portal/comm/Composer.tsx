"use client";

import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { COMM_MAX_BODY, COMM_MAX_FILE_BYTES, type CommAttachmentInput, type CommConversation, type CommMember, type CommSendInput } from "@/lib/comm/types";
import { COMM_INSERT_EVENT, COMM_PICKER_EVENT, availableCommands, findCommand, type CommandResult } from "./commands";
import { searchEmojis } from "./emoji-data";
import PickerPanel from "./PickerPanel";
import CommIcon from "./CommIcons";
import { fmtSize } from "./format";
import type { LocalMessage } from "./useComm";
import c from "./comm.module.css";


type Pending = { id: string; name: string; size: number; status: "uploading" | "done" | "error"; result?: CommAttachmentInput };

export type ComposerHandle = { addFiles: (files: File[]) => void; focus: () => void };

type Props = {
  conv: CommConversation;
  meId: string;
  draft: string;
  team: CommMember[];
  teamMap: Map<string, CommMember>;
  onCommand: (text: string) => CommandResult;
  onHelp: () => void;
  replyTo: LocalMessage | null;
  editing: LocalMessage | null;
  onDraft: (text: string) => void;
  onCancel: () => void;
  onSend: (input: CommSendInput, files: CommAttachmentInput[]) => void;
  onSaveEdit: (text: string) => Promise<boolean>;
  onPoll: () => void;
  onEditLast: () => void;
  onTyping: () => void;
  upload: (files: File[]) => Promise<CommAttachmentInput[]>;
  notify: (msg: string) => void;
};

const Composer = forwardRef<ComposerHandle, Props>(function Composer(p, ref) {
  const [text, setText] = useState(p.draft);
  const [files, setFiles] = useState<Pending[]>([]);
  const [panel, setPanel] = useState<{ tab: "emoji" | "gif"; q: string } | null>(null);
  const [rec, setRec] = useState<{ secs: number } | null>(null);
  const recorder = useRef<{ mr: MediaRecorder; stream: MediaStream; chunks: Blob[]; timer: ReturnType<typeof setInterval>; send: boolean; mime: string } | null>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [caret, setCaret] = useState(0);
  const [sel, setSel] = useState(0);
  const [dismissed, setDismissed] = useState("");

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

  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<{ tab: "emoji" | "gif"; q: string }>).detail;
      if (d) setPanel({ tab: d.tab, q: d.q ?? "" });
    };
    window.addEventListener(COMM_PICKER_EVENT, on);
    return () => window.removeEventListener(COMM_PICKER_EVENT, on);
  }, []);

  useEffect(
    () => () => {
      const r = recorder.current;
      if (r) {
        r.send = false;
        clearInterval(r.timer);
        if (r.mr.state !== "inactive") r.mr.stop();
        r.stream.getTracks().forEach((t) => t.stop());
        recorder.current = null;
      }
    },
    [],
  );

  const stopRecording = (send: boolean) => {
    const r = recorder.current;
    if (!r) return;
    r.send = send;
    clearInterval(r.timer);
    if (r.mr.state !== "inactive") r.mr.stop();
  };

  const startRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      p.notify("Dein Browser unterstützt keine Sprachaufnahme.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find((m) => MediaRecorder.isTypeSupported(m)) ?? "";
      const mr = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      const chunks: Blob[] = [];
      let secs = 0;
      const timer = setInterval(() => {
        secs += 1;
        setRec({ secs });
        if (secs >= 300) stopRecording(true);
      }, 1000);
      recorder.current = { mr, stream, chunks, timer, send: false, mime: mr.mimeType || mime || "audio/webm" };
      mr.ondataavailable = (e) => e.data.size > 0 && chunks.push(e.data);
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const cur = recorder.current;
        recorder.current = null;
        setRec(null);
        if (!cur || !cur.send || chunks.length === 0 || secs < 1) return;
        const type = cur.mime.split(";")[0];
        const ext = type.includes("mp4") ? "m4a" : "webm";
        const now = new Date();
        const file = new File(chunks, `Sprachnachricht-${String(now.getHours()).padStart(2, "0")}${String(now.getMinutes()).padStart(2, "0")}.${ext}`, { type });
        const [res] = await p.upload([file]);
        if (res) p.onSend({ attachments: [res], replyTo: p.replyTo?.id ?? null }, [res]);
      };
      mr.start();
      setRec({ secs: 0 });
    } catch {
      p.notify("Kein Zugriff auf das Mikrofon. Erlaube es in den Browser-Einstellungen.");
    }
  };

  const suggestions = useMemo(() => {
    if (p.editing) return [];
    const before = text.slice(0, caret);
    const cm = /^\/([^\s/]*)$/.exec(before);
    if (cm) {
      const q = cm[1].toLowerCase();
      return availableCommands(p.conv)
        .filter((x) => x.name.startsWith(q) || x.aliases?.some((a) => a.startsWith(q)))
        .map((x) => ({ key: `c-${x.name}`, label: `/${x.name}`, sub: x.description, hint: x.args ?? "", insert: `/${x.name} `, from: 0, to: caret, mention: false }));
    }
    const em = /(?:^|\s):([a-zäöüß]{2,})$/i.exec(before);
    if (em) {
      return searchEmojis(em[1], 8).map((x) => ({ key: `e-${x.emoji}`, label: x.emoji, sub: x.keywords.split(" ").slice(0, 3).join(", "), hint: `:${em[1]}`, insert: `${x.emoji} `, from: caret - em[1].length - 1, to: caret, mention: false }));
    }
    const mm = /(?:^|\s)@([^\s@]*)$/.exec(before);
    if (mm) {
      const q = mm[1].toLowerCase();
      const ids = new Set(p.conv.participants.map((x) => x.id));
      const people = p.team
        .filter((m) => m.id !== p.meId && ids.has(m.id) && m.name.toLowerCase().includes(q))
        .slice(0, 6)
        .map((m) => ({ key: `m-${m.id}`, label: `@${m.name}`, sub: m.position, hint: "", insert: `@${m.name} `, from: caret - mm[1].length - 1, to: caret, mention: true }));
      const all = p.conv.kind === "group" && p.conv.participants.length > 2 && "alle".startsWith(q) ? [{ key: "m-alle", label: "@alle", sub: "Alle in dieser Gruppe", hint: "", insert: "@alle ", from: caret - mm[1].length - 1, to: caret, mention: true }] : [];
      return [...all, ...people];
    }
    return [];
  }, [text, caret, p.editing, p.conv, p.team, p.meId]);

  const suggestOpen = suggestions.length > 0 && dismissed !== text;

  const accept = (i: number) => {
    const s = suggestions[i];
    if (!s) return;
    const next = text.slice(0, s.from) + s.insert + text.slice(s.to);
    setText(next);
    p.onDraft(next);
    setSel(0);
    const pos = s.from + s.insert.length;
    requestAnimationFrame(() => {
      area.current?.focus();
      area.current?.setSelectionRange(pos, pos);
      setCaret(pos);
    });
  };

  useEffect(() => {
    const on = (e: Event) => {
      const t = (e as CustomEvent<string>).detail;
      if (typeof t !== "string") return;
      setText(t);
      p.onDraft(t);
      requestAnimationFrame(() => {
        area.current?.focus();
        area.current?.setSelectionRange(t.length, t.length);
        setCaret(t.length);
      });
    };
    window.addEventListener(COMM_INSERT_EVENT, on);
    return () => window.removeEventListener(COMM_INSERT_EVENT, on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const hintCmd = useMemo(() => {
    const m = /^\/([^\s/]+)\s/.exec(text);
    return m && !suggestOpen ? findCommand(m[1]) : undefined;
  }, [text, suggestOpen]);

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
    const raw = text.trim();
    if (raw.startsWith("/") && !raw.startsWith("//") && ready.length === 0) {
      const res = p.onCommand(raw);
      if (res === "keep") return;
      if (res === "clear") {
        setText("");
        p.onDraft("");
        setCaret(0);
        return;
      }
      setText(res.text);
      p.onDraft(res.text);
      setCaret(res.text.length);
      requestAnimationFrame(() => area.current?.focus());
      return;
    }
    const outgoing = raw.startsWith("//") ? raw.slice(1) : raw;
    p.onSend({ body: outgoing, replyTo: p.replyTo?.id ?? null, attachments: ready }, ready);
    setText("");
    p.onDraft("");
    setFiles([]);
    setPanel(null);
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
      {suggestOpen && (
        <ul className={c.suggest} role="listbox">
          {suggestions.map((x, i) => (
            <li key={x.key}>
              <button type="button" role="option" aria-selected={i === sel} data-active={i === sel ? "true" : "false"} onMouseEnter={() => setSel(i)} onMouseDown={(e) => { e.preventDefault(); accept(i); }}>
                <strong>{x.label}</strong>
                {x.hint && <small>{x.hint}</small>}
                <span>{x.sub}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {hintCmd && (
        <div className={c.cmdHint}>
          <strong>/{hintCmd.name}</strong> {hintCmd.args && <em>{hintCmd.args}</em>}
          <span>{hintCmd.description}</span>
        </div>
      )}
      {rec && (
        <div className={c.recBar}>
          <button type="button" className={c.iconBtn} onClick={() => stopRecording(false)} aria-label="Aufnahme verwerfen" title="Verwerfen">
            <CommIcon name="trash" />
          </button>
          <span className={c.recDot} />
          <span className={c.recTime}>
            {Math.floor(rec.secs / 60)}:{String(rec.secs % 60).padStart(2, "0")}
          </span>
          <span className={c.recHint}>Aufnahme läuft … (max. 5 Min.)</span>
          <button type="button" className={c.sendBtn} onClick={() => stopRecording(true)} aria-label="Sprachnachricht senden" title="Senden">
            <CommIcon name="send" />
          </button>
        </div>
      )}
      <div className={c.composerRow} hidden={rec !== null}>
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
            <button type="button" className={c.iconBtn} onClick={p.onHelp} aria-label="Befehle anzeigen" title="Befehle (/)">
              <CommIcon name="slash" />
            </button>
          </>
        )}
        <div className={c.inputWrap}>
          <textarea
            ref={area}
            rows={1}
            value={text}
            maxLength={COMM_MAX_BODY}
            placeholder={p.editing ? "Nachricht bearbeiten …" : "Nachricht schreiben … (/ für Befehle, @ für Erwähnung)"}
            onChange={(e) => {
              setText(e.target.value);
              setCaret(e.target.selectionStart ?? e.target.value.length);
              setSel(0);
              p.onDraft(e.target.value);
              if (e.target.value) p.onTyping();
            }}
            onSelect={(e) => setCaret(e.currentTarget.selectionStart ?? 0)}
            onKeyDown={(e) => {
              if (suggestOpen) {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setSel((v) => (v + 1) % suggestions.length);
                  return;
                }
                if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setSel((v) => (v - 1 + suggestions.length) % suggestions.length);
                  return;
                }
                if (e.key === "Tab" || (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing)) {
                  e.preventDefault();
                  accept(Math.min(sel, suggestions.length - 1));
                  return;
                }
                if (e.key === "Escape") {
                  e.preventDefault();
                  setDismissed(text);
                  return;
                }
              }
              if (e.key === "ArrowUp" && !p.editing && text === "" && files.length === 0) {
                e.preventDefault();
                p.onEditLast();
                return;
              }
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
          <div className={c.emojiWrap}>
            <button type="button" className={c.iconBtn} onClick={() => setPanel((v) => (v?.tab === "emoji" ? null : { tab: "emoji", q: "" }))} aria-label="Emoji" title="Emoji">
              <CommIcon name="smile" />
            </button>
            <button type="button" className={`${c.iconBtn} ${c.gifBtn}`} onClick={() => setPanel((v) => (v?.tab === "gif" ? null : { tab: "gif", q: "" }))} aria-label="GIF" title="GIF">
              GIF
            </button>
            {panel && (
              <PickerPanel
                key={panel.tab + panel.q}
                initialTab={panel.tab}
                initialQuery={panel.q}
                onEmoji={insert}
                onGif={(url) => {
                  p.onSend({ body: `gif:${url}`, replyTo: p.replyTo?.id ?? null }, []);
                  setPanel(null);
                }}
                onClose={() => setPanel(null)}
              />
            )}
          </div>
        </div>
        {!p.editing && !canSend && files.length === 0 ? (
          <button type="button" className={c.sendBtn} onClick={() => void startRecording()} aria-label="Sprachnachricht aufnehmen" title="Sprachnachricht aufnehmen">
            <CommIcon name="mic" />
          </button>
        ) : (
          <button type="button" className={c.sendBtn} onClick={() => void submit()} disabled={!canSend} aria-label={p.editing ? "Speichern" : "Senden"}>
            <CommIcon name={p.editing ? "check" : "send"} />
          </button>
        )}
      </div>
    </div>
  );
});

export default Composer;
