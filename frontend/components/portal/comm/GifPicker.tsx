"use client";

import { useEffect, useState } from "react";
import { fetchJson } from "@/lib/fetch-json";
import CommIcon from "./CommIcons";
import c from "./comm.module.css";

type Gif = { id: string; title: string; url: string; preview: string };

type Props = { initialQuery?: string; onPick: (url: string) => void };

export default function GifPicker({ initialQuery = "", onPick }: Props) {
  const [q, setQ] = useState(initialQuery);
  const [items, setItems] = useState<Gif[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    setItems(null);
    setError("");
    const t = setTimeout(async () => {
      const res = await fetchJson<Gif[]>(`/api/portal/comm/gifs?q=${encodeURIComponent(q.trim())}`, { fallbackError: "GIFs konnten nicht geladen werden." });
      if (!alive) return;
      if (res.ok) setItems(res.data);
      else setError(res.error);
    }, q ? 350 : 0);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [q]);

  return (
    <div className={c.picker}>
      <label className={c.pickerSearch}>
        <CommIcon name="search" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="GIF suchen, z. B. applaus, danke, party" autoFocus />
      </label>
      <div className={c.gifGrid}>
        {error && <p className={c.hitNote}>{error}</p>}
        {!items && !error && <p className={c.hitNote}>Lädt …</p>}
        {items && items.length === 0 && <p className={c.hitNote}>Keine GIFs gefunden.</p>}
        {(items ?? []).map((g) => (
          <button key={g.id} type="button" onClick={() => onPick(g.url)} title={g.title}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={g.preview} alt={g.title} loading="lazy" />
          </button>
        ))}
      </div>
      <div className={c.gifCredit}>{q.trim() ? "Suchergebnisse" : "Im Trend"} · Powered by GIPHY</div>
    </div>
  );
}
