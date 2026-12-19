/** Minimaler RSS-Parser für <item>, ohne Abhängigkeit. Ergebnis ist reiner Text. Rein. */

export type RssItem = { title: string; link: string; pubDate: string | null; description: string };

const MAX_INPUT = 1_000_000;
const MAX_ITEMS = 50;

function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|#39|nbsp);/gi, (m, e: string) => {
    const k = e.toLowerCase();
    if (k === "amp") return "&";
    if (k === "lt") return "<";
    if (k === "gt") return ">";
    if (k === "quot") return '"';
    if (k === "apos" || k === "#39") return "'";
    if (k === "nbsp") return " ";
    const code = k.startsWith("#x") ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10);
    return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : m;
  });
}

function unwrapCdata(s: string): string {
  return s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
}

/** Text ohne Tags; Skripte und Styles samt Inhalt weg. */
export function stripTags(s: string): string {
  return s
    .replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function field(block: string, tag: string): string | null {
  const m = block.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "i"));
  return m ? m[1] : null;
}

/** Text eines Felds: CDATA auflösen, Entities dekodieren (zweimal: Feeds kodieren HTML doppelt), Tags weg. */
function text(raw: string | null): string {
  if (raw === null) return "";
  const once = decodeEntities(unwrapCdata(raw));
  return stripTags(decodeEntities(stripTags(once)));
}

/** Text aus HTML-kodierten Feldern (z. B. Stack-Exchange-Titel). */
export function plainText(s: string): string {
  return text(s);
}

export function parseRss(xml: string): RssItem[] {
  if (typeof xml !== "string" || !xml) return [];
  const input = xml.slice(0, MAX_INPUT);
  const out: RssItem[] = [];
  const re = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(input)) && out.length < MAX_ITEMS) {
    const block = m[1];
    const link = decodeEntities(unwrapCdata(field(block, "link") ?? "")).trim();
    const title = text(field(block, "title"));
    if (!link || !title) continue;
    const pub = text(field(block, "pubDate"));
    out.push({ title: title.slice(0, 300), link, pubDate: pub || null, description: text(field(block, "description")).slice(0, 500) });
  }
  return out;
}
