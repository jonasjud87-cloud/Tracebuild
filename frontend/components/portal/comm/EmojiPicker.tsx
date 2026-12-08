"use client";

import { useMemo, useState } from "react";
import { EMOJI_CATEGORIES, pushRecent, readRecent, searchEmojis } from "./emoji-data";
import CommIcon from "./CommIcons";
import c from "./comm.module.css";

type Props = { onPick: (emoji: string) => void; autoFocus?: boolean };

export default function EmojiPicker({ onPick, autoFocus }: Props) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("recent");
  const [recent, setRecent] = useState<string[]>(() => (typeof window === "undefined" ? [] : readRecent()));

  const results = useMemo(() => searchEmojis(q), [q]);
  const active = cat === "recent" && recent.length === 0 ? EMOJI_CATEGORIES[0].id : cat;
  const category = EMOJI_CATEGORIES.find((x) => x.id === active);
  const list = q.trim() ? results.map((e) => e.emoji) : active === "recent" ? recent : (category?.items.map((i) => i.split(" ")[0]) ?? []);

  const pick = (e: string) => {
    setRecent(pushRecent(e));
    onPick(e);
  };

  return (
    <div className={c.picker}>
      <label className={c.pickerSearch}>
        <CommIcon name="search" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Emoji suchen, z. B. herz, bau, lachen" autoFocus={autoFocus} />
      </label>
      {!q.trim() && (
        <div className={c.pickerTabs}>
          {recent.length > 0 && (
            <button type="button" data-active={active === "recent" ? "true" : "false"} onClick={() => setCat("recent")} title="Zuletzt verwendet">
              🕘
            </button>
          )}
          {EMOJI_CATEGORIES.map((x) => (
            <button key={x.id} type="button" data-active={active === x.id ? "true" : "false"} onClick={() => setCat(x.id)} title={x.label}>
              {x.icon}
            </button>
          ))}
        </div>
      )}
      <div className={c.pickerLabel}>{q.trim() ? `Treffer (${list.length})` : active === "recent" ? "Zuletzt verwendet" : category?.label}</div>
      <div className={c.pickerGrid}>
        {list.map((e) => (
          <button key={e} type="button" onClick={() => pick(e)}>
            {e}
          </button>
        ))}
        {list.length === 0 && <p className={c.hitNote}>Kein Emoji gefunden.</p>}
      </div>
    </div>
  );
}
