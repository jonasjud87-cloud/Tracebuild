import type { PortalIconName } from "@/lib/portal-nav";

export type HubModule = { slug: string; label: string; sub: string; icon: PortalIconName; x: number; y: number };

export const HUB_MODULES: HubModule[] = [
  { slug: "team", label: "Team & Organisation", sub: "Menschen, Rollen, Struktur", icon: "users", x: 50, y: 12 },
  { slug: "kommunikation", label: "Kommunikation", sub: "Mail, Austausch, Updates", icon: "mail", x: 30, y: 46 },
  { slug: "agents", label: "Agents", sub: "KI-Agents verwalten & steuern", icon: "sparkle", x: 72, y: 31 },
  { slug: "projekte", label: "Projekte", sub: "Planung, Umsetzung, Kontrolle", icon: "layers", x: 16, y: 66 },
  { slug: "finanzen", label: "Finanzen", sub: "Umsatz, Kosten, Planung", icon: "chart", x: 85, y: 55 },
  { slug: "produkte", label: "Produkte", sub: "TRACEBUILD Architect & mehr", icon: "box", x: 27, y: 86 },
  { slug: "entwicklung", label: "Unternehmensentwicklung", sub: "Ziele, Strategie, Wachstum", icon: "trend", x: 74, y: 81 },
];

export type Kpi = { label: string; value: number; prefix?: string; delta: string; tone: "up" | "flat"; icon: PortalIconName };

export const KPIS: Kpi[] = [
  { label: "Produkte", value: 3, delta: "+1", tone: "up", icon: "box" },
  { label: "Team", value: 6, delta: "+2", tone: "up", icon: "users" },
  { label: "Projekte", value: 8, delta: "0", tone: "flat", icon: "layers" },
  { label: "Umsatz (YTD)", value: 4200, prefix: "CHF ", delta: "+32%", tone: "up", icon: "chart" },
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

export type CalEvent = { id: string; day: string; date: number; title: string; time: string; tone: "sand" | "bronze" | "white" };

export const EVENTS: CalEvent[] = [
  { id: "e1", day: "Di", date: 9, title: "Team-Meeting", time: "15:00 – 16:00", tone: "sand" },
  { id: "e2", day: "Mi", date: 10, title: "Investor Call", time: "10:00 – 10:45", tone: "bronze" },
  { id: "e3", day: "Do", date: 11, title: "Produkt-Review", time: "14:00 – 15:30", tone: "white" },
];

export type Tool = { label: string; href: string; icon: PortalIconName };

export const TOOLS: Tool[] = [
  { label: "GitHub", href: "https://github.com/Tracebuild", icon: "github" },
  { label: "Vercel", href: "https://vercel.com/dashboard", icon: "vercel" },
  { label: "Supabase", href: "https://supabase.com/dashboard", icon: "supabase" },
  { label: "Notion", href: "https://www.notion.so", icon: "notion" },
  { label: "Figma", href: "https://www.figma.com", icon: "figma" },
  { label: "Drive", href: "https://drive.google.com", icon: "drive" },
  { label: "Sentry", href: "https://sentry.io", icon: "sentry" },
];

export const NOTICES = [
  { id: "n1", title: "Pilotphase Architekturbüros", text: "Feedback bis Freitag einholen." },
  { id: "n2", title: "Normendatenbank", text: "Update & Synchronisation läuft." },
  { id: "n3", title: "Team", text: "Neues Mitglied eingetroffen." },
];

export const UNREAD_MAILS = MAILS.filter((m) => m.unread).length;
export const OPEN_TASKS = TASKS.length;
