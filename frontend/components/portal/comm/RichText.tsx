import type { ReactNode } from "react";
import c from "./comm.module.css";

type Props = { text: string; names: string[]; meName: string };

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export default function RichText({ text, names, meName }: Props) {
  const sorted = [...names].filter(Boolean).sort((a, b) => b.length - a.length);
  const mention = sorted.length ? `@(?:${sorted.map(escape).join("|")})` : "";
  const parts = [
    "`[^`\\n]+`",
    "(?<![\\w*])\\*[^\\s*](?:[^*\\n]*[^\\s*])?\\*(?![\\w*])",
    "(?<![\\w\\\\])_[^\\s_](?:[^_\\n]*[^\\s_])?_(?![\\w])",
    "(?<![\\w~])~[^\\s~](?:[^~\\n]*[^\\s~])?~(?![\\w~])",
    "https?:\\/\\/[^\\s<]+[^\\s<.,;:!?)\\]]",
  ];
  if (mention) parts.push(mention);
  const re = new RegExp(parts.join("|"), "gu");
  const out: ReactNode[] = [];
  let last = 0;
  let key = 0;
  for (const m of Array.from(text.matchAll(re))) {
    const tok = m[0];
    const at = m.index ?? 0;
    if (at > last) out.push(text.slice(last, at));
    if (tok.startsWith("`")) out.push(<code key={key++}>{tok.slice(1, -1)}</code>);
    else if (tok.startsWith("*")) out.push(<strong key={key++}>{tok.slice(1, -1)}</strong>);
    else if (tok.startsWith("_")) out.push(<em key={key++}>{tok.slice(1, -1)}</em>);
    else if (tok.startsWith("~")) out.push(<s key={key++}>{tok.slice(1, -1)}</s>);
    else if (tok.startsWith("@")) out.push(<span key={key++} className={c.mention} data-me={tok.slice(1).toLowerCase() === meName.toLowerCase() || tok.toLowerCase() === "@alle" ? "true" : "false"}>{tok}</span>);
    else out.push(<a key={key++} href={tok} target="_blank" rel="noopener noreferrer">{tok}</a>);
    last = at + tok.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{out}</>;
}
