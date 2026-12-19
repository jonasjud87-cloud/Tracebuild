export type PortalIconName =
  | "home"
  | "folder"
  | "check"
  | "users"
  | "sparkle"
  | "file"
  | "finance"
  | "chart"
  | "settings"
  | "layers"
  | "rocket"
  | "calendar"
  | "search"
  | "arrow"
  | "chevron"
  | "menu"
  | "close"
  | "logout"
  | "globe"
  | "mail"
  | "box"
  | "bell"
  | "trend"
  | "briefcase"
  | "plus"
  | "github"
  | "vercel"
  | "supabase"
  | "notion"
  | "figma"
  | "drive"
  | "sentry";

export type PortalSection = {
  slug: string;
  label: string;
  icon: PortalIconName;
  hint: string;
};

export const PORTAL_SECTIONS: PortalSection[] = [
  { slug: "kommunikation", label: "Kommunikation", icon: "mail", hint: "Mail, Austausch und Updates an einem Ort." },
  { slug: "aufgaben", label: "Aufgaben", icon: "check", hint: "Aufgaben für das Team, mit Zuständigkeit und Fälligkeit." },
  { slug: "kalender", label: "Kalender", icon: "calendar", hint: "Termine, Fristen und Meilensteine des Teams." },
  { slug: "projekte", label: "Projekte", icon: "folder", hint: "Planung, Umsetzung und Kontrolle aller Projekte." },
  { slug: "produkte", label: "Produkte", icon: "box", hint: "Tracebuild Architect und die kommenden Lösungen." },
  { slug: "agents", label: "Agents", icon: "sparkle", hint: "KI-Agents verwalten und steuern." },
  { slug: "automationen", label: "Automationen", icon: "rocket", hint: "Wiederkehrende Abläufe per Knopfdruck starten." },
  { slug: "team", label: "Team & Organisation", icon: "users", hint: "Menschen, Rollen und Struktur." },
  { slug: "finanzen", label: "Finanzen", icon: "finance", hint: "Umsatz, Kosten und Planung." },
  { slug: "ressourcen", label: "Ressourcen", icon: "briefcase", hint: "Werkzeuge, Konten und Zugänge des Unternehmens." },
  { slug: "dokumente", label: "Dokumente", icon: "file", hint: "Pläne, Normen und Unterlagen an einem Ort." },
  { slug: "entwicklung", label: "Unternehmensentwicklung", icon: "trend", hint: "Ziele, Strategie und Wachstum." },
  { slug: "einstellungen", label: "Einstellungen", icon: "settings", hint: "Einstellungen für das Unternehmensportal." },
];

/** Gruppen der Seitenleiste. Leerer Slug = Übersicht, alle anderen müssen in PORTAL_SECTIONS stehen. */
export const GROUP_DEFS: { label: string; slugs: string[] }[] = [
  { label: "Haupt", slugs: ["", "kommunikation", "aufgaben", "kalender"] },
  { label: "Geschäft", slugs: ["projekte", "produkte", "finanzen"] },
  { label: "Team", slugs: ["team", "agents", "automationen"] },
  { label: "Workspace", slugs: ["ressourcen", "dokumente", "entwicklung"] },
];

export const PORTAL_MAIN_NAV = [
  "kommunikation",
  "aufgaben",
  "kalender",
  "projekte",
  "produkte",
  "agents",
  "team",
  "finanzen",
  "ressourcen",
  "dokumente",
  "entwicklung",
];

export function findPortalSection(slug: string): PortalSection | undefined {
  return PORTAL_SECTIONS.find((s) => s.slug === slug);
}
