"use client";

import { useEffect, useRef, useState } from "react";
import EmojiPicker from "./EmojiPicker";
import GifPicker from "./GifPicker";
import c from "./comm.module.css";

type Props = { initialTab?: "emoji" | "gif"; initialQuery?: string; onEmoji: (emoji: string) => void; onGif: (url: string) => void; onClose: () => void };

export default function PickerPanel({ initialTab = "emoji", initialQuery = "", onEmoji, onGif, onClose }: Props) {
  const [tab, setTab] = useState(initialTab);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const off = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("mousedown", off);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("mousedown", off);
      document.removeEventListener("keydown", key);
    };
  }, [onClose]);

  return (
    <div className={c.pickerPanel} ref={ref}>
      <div className={c.pickerSwitch}>
        <button type="button" data-active={tab === "emoji" ? "true" : "false"} onClick={() => setTab("emoji")}>
          Emojis
        </button>
        <button type="button" data-active={tab === "gif" ? "true" : "false"} onClick={() => setTab("gif")}>
          GIFs
        </button>
      </div>
      {tab === "emoji" ? <EmojiPicker onPick={onEmoji} autoFocus /> : <GifPicker initialQuery={initialQuery} onPick={onGif} />}
    </div>
  );
}
