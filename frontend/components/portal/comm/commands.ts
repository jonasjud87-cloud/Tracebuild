import type { CommConversation, CommMember, CommPollInput } from "@/lib/comm/types";

export type CommandGroup = "Nachrichten" | "Chat" | "Gruppe" | "Navigation" | "Profil";

export type CommandDef = {
  name: string;
  aliases?: string[];
  args?: string;
  description: string;
  example: string;
  group: CommandGroup;
  scope?: "group" | "group-admin";
};

export const COMMANDS: CommandDef[] = [
  { name: "poll", args: "Frage | Option 1 | Option 2 …", description: "Erstellt eine Abstimmung. Ohne Angaben öffnet sich der Dialog.", example: "/poll Mittagessen? | Pizza | Sushi | Salat", group: "Nachrichten" },
  { name: "me", args: "Text", description: "Sendet eine Aktion in kursiv, zum Beispiel «Livio schaut sich die Pläne an».", example: "/me schaut sich die Pläne an", group: "Nachrichten" },
  { name: "shrug", args: "[Text]", description: "Hängt ¯\\_(ツ)_/¯ an deinen Text.", example: "/shrug keine Ahnung", group: "Nachrichten" },
  { name: "gif", args: "[Suchbegriff]", description: "Öffnet die GIF-Suche und sendet das gewählte GIF.", example: "/gif applaus", group: "Nachrichten" },
  { name: "emoji", args: "[Suchbegriff]", description: "Öffnet die Emoji-Auswahl mit Suche. Im Text geht auch :herz und dann Tab.", example: "/emoji party", group: "Nachrichten" },
  { name: "datum", description: "Fügt das heutige Datum ins Eingabefeld ein.", example: "/datum", group: "Nachrichten" },
  { name: "zeit", description: "Fügt die aktuelle Uhrzeit ins Eingabefeld ein.", example: "/zeit", group: "Nachrichten" },
  { name: "mute", description: "Schaltet diesen Chat stumm.", example: "/mute", group: "Chat" },
  { name: "unmute", description: "Hebt die Stummschaltung auf.", example: "/unmute", group: "Chat" },
  { name: "pin", description: "Heftet diesen Chat oben in der Liste an.", example: "/pin", group: "Chat" },
  { name: "unpin", description: "Löst den Chat von der Anheftung.", example: "/unpin", group: "Chat" },
  { name: "info", aliases: ["details"], description: "Öffnet oder schliesst die Details des Chats.", example: "/info", group: "Chat" },
  { name: "angeheftet", aliases: ["pins"], description: "Zeigt die angehefteten Nachrichten in den Details.", example: "/angeheftet", group: "Chat" },
  { name: "rename", args: "Neuer Name", description: "Benennt die Gruppe um.", example: "/rename Bauleitung Süd", group: "Gruppe", scope: "group-admin" },
  { name: "beschreibung", args: "Text", description: "Ändert die Gruppenbeschreibung.", example: "/beschreibung Wöchentliche Koordination", group: "Gruppe", scope: "group-admin" },
  { name: "add", args: "Name", description: "Fügt eine Person zur Gruppe hinzu.", example: "/add Jonas", group: "Gruppe", scope: "group-admin" },
  { name: "remove", args: "Name", description: "Entfernt eine Person aus der Gruppe.", example: "/remove Jonas", group: "Gruppe", scope: "group-admin" },
  { name: "leave", aliases: ["verlassen"], description: "Verlässt die Gruppe.", example: "/leave", group: "Gruppe", scope: "group" },
  { name: "dm", args: "Name", description: "Öffnet eine Direktnachricht mit dieser Person.", example: "/dm Jonas", group: "Navigation" },
  { name: "neu", description: "Öffnet den Dialog für einen neuen Chat.", example: "/neu", group: "Navigation" },
  { name: "gruppe", args: "[Name]", description: "Öffnet den Dialog zum Erstellen einer Gruppe.", example: "/gruppe Projekt Alpen", group: "Navigation" },
  { name: "suche", args: "Text", description: "Durchsucht alle Chats und Nachrichten.", example: "/suche Offerte", group: "Navigation" },
  { name: "gespeichert", aliases: ["stars"], description: "Zeigt deine gespeicherten Nachrichten.", example: "/gespeichert", group: "Navigation" },
  { name: "gelesen", description: "Markiert alle Chats als gelesen.", example: "/gelesen", group: "Navigation" },
  { name: "help", aliases: ["hilfe", "befehle"], description: "Zeigt diese Übersicht aller Befehle.", example: "/help", group: "Navigation" },
  { name: "status", args: "verfügbar | beschäftigt | abwesend", description: "Setzt deinen Status für das ganze Team.", example: "/status beschäftigt", group: "Profil" },
  { name: "profil", description: "Öffnet dein Profil mit Funktion und Beschreibung.", example: "/profil", group: "Profil" },
];

export const COMMAND_GROUPS: CommandGroup[] = ["Nachrichten", "Chat", "Gruppe", "Navigation", "Profil"];

export function availableCommands(conv: CommConversation | null): CommandDef[] {
  return COMMANDS.filter((c) => {
    if (!c.scope) return true;
    if (!conv || conv.kind !== "group") return false;
    return c.scope === "group" || conv.myRole === "admin";
  });
}

export function findCommand(name: string): CommandDef | undefined {
  const n = name.toLowerCase();
  return COMMANDS.find((c) => c.name === n || c.aliases?.includes(n));
}

export function parseCommand(text: string): { name: string; rest: string } | null {
  const m = /^\/([^\s/]+)(?:\s+([\s\S]*))?$/.exec(text.trim());
  if (!m) return null;
  return { name: m[1].toLowerCase(), rest: (m[2] ?? "").trim() };
}

export type MemberMatch = { ok: true; member: CommMember } | { ok: false; error: string };

export function resolveMember(query: string, team: CommMember[], meId: string): MemberMatch {
  const q = query.trim().replace(/^@/, "").toLowerCase();
  if (!q) return { ok: false, error: "Bitte einen Namen angeben." };
  const others = team.filter((m) => m.id !== meId);
  const exact = others.filter((m) => m.name.toLowerCase() === q);
  if (exact.length === 1) return { ok: true, member: exact[0] };
  const starts = others.filter((m) => m.name.toLowerCase().startsWith(q) || m.name.toLowerCase().split(/\s+/).some((p) => p.startsWith(q)));
  if (starts.length === 1) return { ok: true, member: starts[0] };
  if (starts.length > 1) return { ok: false, error: `Mehrere Treffer: ${starts.map((m) => m.name).join(", ")}. Bitte genauer.` };
  const contains = others.filter((m) => m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q));
  if (contains.length === 1) return { ok: true, member: contains[0] };
  if (contains.length > 1) return { ok: false, error: `Mehrere Treffer: ${contains.map((m) => m.name).join(", ")}. Bitte genauer.` };
  return { ok: false, error: `Niemand mit dem Namen «${query.trim()}» gefunden.` };
}

export function parsePollArgs(rest: string): { ok: true; poll: CommPollInput } | { ok: false; error: string } {
  const parts = rest.split("|").map((p) => p.trim()).filter(Boolean);
  if (parts.length < 3) return { ok: false, error: "Format: /poll Frage | Option 1 | Option 2" };
  const [question, ...options] = parts;
  if (question.length > 200) return { ok: false, error: "Die Frage ist zu lang (max. 200 Zeichen)." };
  const unique = Array.from(new Set(options));
  if (unique.length < 2) return { ok: false, error: "Mindestens zwei verschiedene Optionen nötig." };
  if (unique.length > 10) return { ok: false, error: "Maximal 10 Optionen." };
  if (unique.some((o) => o.length > 100)) return { ok: false, error: "Eine Option ist zu lang (max. 100 Zeichen)." };
  return { ok: true, poll: { question, options: unique, multiple: false, anonymous: false, closesAt: null } };
}

export function parseAvailability(word: string): "available" | "busy" | "away" | null {
  const w = word.trim().toLowerCase();
  if (["verfügbar", "verfuegbar", "online", "available", "frei"].includes(w)) return "available";
  if (["beschäftigt", "beschaeftigt", "busy", "nicht stören", "dnd"].includes(w)) return "busy";
  if (["abwesend", "away", "weg", "pause"].includes(w)) return "away";
  return null;
}

export type CommUi = {
  openNew: (tab?: "dm" | "group", title?: string) => void;
  openSaved: () => void;
  openHelp: () => void;
  openProfile: (userId: string) => void;
  search: (q: string) => void;
  toggleInfo: (show?: boolean) => void;
};

export type CommandResult = "clear" | "keep" | { text: string };

export const COMM_INSERT_EVENT = "tb-comm-insert";

export const COMM_PICKER_EVENT = "tb-comm-picker";
