import type { PortalIconName } from "@/lib/portal-nav";

export type HubSide = "left" | "right" | "top";
export type HubModule = {
  slug: string;
  label: string;
  sub: string;
  icon: PortalIconName;
  side: HubSide;
  order: number;
  room: { x: number; y: number };
};

export const HUB_INTRO_KEY = "tb-hub-intro";
export const HUB_OPEN_SEARCH = "tb-open-search";
export const HUB_IMAGE = { width: 1774, height: 887 };

export const HUB_MODULES: HubModule[] = [
  { slug: "team", label: "Team & Organisation", sub: "Menschen, Rollen, Struktur", icon: "users", side: "top", order: 0, room: { x: 930, y: 392 } },
  { slug: "kommunikation", label: "Kommunikation", sub: "Mail, Austausch, Updates", icon: "mail", side: "left", order: 0, room: { x: 505, y: 295 } },
  { slug: "projekte", label: "Projekte", sub: "Planung, Umsetzung, Kontrolle", icon: "layers", side: "left", order: 1, room: { x: 470, y: 458 } },
  { slug: "produkte", label: "Produkte", sub: "Tracebuild Architect & mehr", icon: "box", side: "left", order: 2, room: { x: 470, y: 596 } },
  { slug: "agents", label: "Agents", sub: "KI-Agents verwalten & steuern", icon: "sparkle", side: "right", order: 0, room: { x: 1255, y: 300 } },
  { slug: "finanzen", label: "Finanzen", sub: "Umsatz, Kosten, Planung", icon: "chart", side: "right", order: 1, room: { x: 1265, y: 462 } },
  { slug: "entwicklung", label: "Unternehmensentwicklung", sub: "Ziele, Strategie, Wachstum", icon: "trend", side: "right", order: 2, room: { x: 1265, y: 598 } },
];

export type Kpi = { label: string; value: number; prefix?: string; delta: string; tone: "up" | "flat" | "down"; icon: PortalIconName };

export const KPIS: Kpi[] = [
  { label: "Produkte", value: 3, delta: "+1", tone: "up", icon: "box" },
  { label: "Team", value: 6, delta: "+2", tone: "up", icon: "users" },
  { label: "Projekte", value: 8, delta: "0", tone: "flat", icon: "layers" },
  { label: "Umsatz YTD", value: 4200, prefix: "CHF ", delta: "+32%", tone: "up", icon: "chart" },
];

export type Mail = { id: string; from: string; subject: string; time: string; unread: boolean };

export const MAILS: Mail[] = [
  { id: "m1", from: "Architekturbüro Meier", subject: "Feedback zur Pilotphase", time: "16:24", unread: true },
  { id: "m2", from: "Team", subject: "Roadmap Q1 – Entwurf", time: "14:07", unread: true },
  { id: "m3", from: "Supabase", subject: "Service Update – Wartung", time: "11:32", unread: true },
];

export type Priority = "Hoch" | "Mittel" | "Niedrig";
export type Task = { id: string; title: string; prio: Priority };

export const TASKS: Task[] = [
  { id: "t1", title: "Pilot-Feedback auswerten", prio: "Hoch" },
  { id: "t2", title: "Investor Pitch finalisieren", prio: "Mittel" },
  { id: "t3", title: "Website überarbeiten", prio: "Mittel" },
  { id: "t4", title: "Team-Meeting vorbereiten", prio: "Niedrig" },
  { id: "t5", title: "Normendatenbank prüfen", prio: "Mittel" },
  { id: "t6", title: "Preismodell festlegen", prio: "Hoch" },
  { id: "t7", title: "Datenschutz-Check", prio: "Niedrig" },
];

export type CalTone = "blue" | "cyan" | "green" | "yellow" | "orange" | "red" | "pink" | "violet";
export type CalEvent = { id: string; day: string; date: number; title: string; time: string; tone: CalTone };

export const EVENTS: CalEvent[] = [
  { id: "e1", day: "Di", date: 9, title: "Team-Meeting", time: "15:00 – 16:00", tone: "blue" },
  { id: "e2", day: "Mi", date: 10, title: "Investor Call", time: "10:00 – 10:45", tone: "violet" },
  { id: "e3", day: "Do", date: 11, title: "Produkt-Review", time: "14:00 – 15:30", tone: "green" },
];

export type Tool = { label: string; href: string; logo: string };

export const TOOLS: Tool[] = [
  { label: "GitHub", href: "https://github.com/Tracebuild", logo: "/landing/tools/tool-github.svg" },
  { label: "Vercel", href: "https://vercel.com/dashboard", logo: "/landing/tools/tool-vercel.svg" },
  { label: "Supabase", href: "https://supabase.com/dashboard", logo: "/landing/tools/tool-supabase.svg" },
  { label: "Notion", href: "https://www.notion.so", logo: "/landing/tools/tool-notion.svg" },
  { label: "Figma", href: "https://www.figma.com", logo: "/landing/tools/tool-figma.svg" },
  { label: "Drive", href: "https://drive.google.com", logo: "/landing/tools/tool-googledrive.svg" },
  { label: "Sentry", href: "https://sentry.io", logo: "/landing/tools/tool-sentry.svg" },
];

export const NOTICES = [
  { id: "n1", title: "Pilotphase Architekturbüros", text: "Feedback bis Freitag einholen." },
  { id: "n2", title: "Normendatenbank", text: "Update & Synchronisation läuft." },
  { id: "n3", title: "Team", text: "Neues Mitglied eingetroffen." },
];

export const UNREAD_MAILS = MAILS.filter((m) => m.unread).length;
export const OPEN_TASKS = TASKS.length;
