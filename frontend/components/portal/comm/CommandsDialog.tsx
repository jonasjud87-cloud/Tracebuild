"use client";

import { useMemo, useState } from "react";
import type { CommConversation } from "@/lib/comm/types";
import CommIcon from "./CommIcons";
import { COMMANDS, COMMAND_GROUPS, availableCommands } from "./commands";
import c from "./comm.module.css";

type Props = { conv: CommConversation | null; onClose: () => void; onPick?: (text: string) => void };

const FORMATS: [string, string][] = [
  ["*fett*", "fett"],
  ["_kursiv_", "kursiv"],
  ["~durchgestrichen~", "durchgestrichen"],
  ["`code`", "Code"],
  ["@Name", "Person erwähnen (Autovervollständigung beim Tippen von @)"],
  ["//Text", "Sendet eine Nachricht, die mit einem Schrägstrich beginnt"],
];

export default function CommandsDialog({ conv, onClose, onPick }: Props) {
  const [q, setQ] = useState("");
  const ok = useMemo(() => new Set(availableCommands(conv).map((x) => x.name)), [conv]);
  const query = q.trim().replace(/^\//, "").toLowerCase();
  const list = COMMANDS.filter((x) => !query || x.name.includes(query) || x.aliases?.some((a) => a.includes(query)) || x.description.toLowerCase().includes(query));

  return (
    <div className={c.overlay} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={c.dialog} data-wide="true" role="dialog" aria-modal="true" aria-label="Befehle">
        <div className={c.dialogHead}>
          <h2>Befehle</h2>
          <button type="button" className={c.iconBtn} onClick={onClose} aria-label="Schliessen">
            <CommIcon name="x" />
          </button>
        </div>
        <p className={c.dialogText}>Tippe im Eingabefeld ein <b>/</b>, dann erscheint die Auswahl. Mit Tab oder Enter wird ein Befehl übernommen.</p>
        <label className={c.searchBox}>
          <CommIcon name="search" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Befehl suchen" autoFocus />
        </label>
        <div className={c.cmdScroll}>
          {COMMAND_GROUPS.map((g) => {
            const items = list.filter((x) => x.group === g);
            if (items.length === 0) return null;
            return (
              <section key={g} className={c.cmdGroup}>
                <h4>{g}</h4>
                <ul>
                  {items.map((x) => (
                    <li key={x.name} data-off={ok.has(x.name) ? "false" : "true"}>
                      <button type="button" disabled={!onPick || !ok.has(x.name)} onClick={() => { onPick?.(`/${x.name} `); onClose(); }}>
                        <span className={c.cmdName}>
                          /{x.name}
                          {x.args && <small>{x.args}</small>}
                        </span>
                        <span className={c.cmdDesc}>{x.description}</span>
                        <code>{x.example}</code>
                        {x.aliases && <span className={c.cmdAlias}>auch: {x.aliases.map((a) => `/${a}`).join(", ")}</span>}
                        {x.scope && <span className={c.cmdAlias}>{x.scope === "group-admin" ? "Nur Gruppen-Admins" : "Nur in Gruppen"}</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
          {list.length === 0 && <p className={c.hitNote}>Kein Befehl gefunden.</p>}
          {!query && (
            <section className={c.cmdGroup}>
              <h4>Formatierung und Erwähnungen</h4>
              <ul>
                {FORMATS.map(([syn, desc]) => (
                  <li key={syn}>
                    <div className={c.cmdFormat}>
                      <code>{syn}</code>
                      <span>{desc}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
