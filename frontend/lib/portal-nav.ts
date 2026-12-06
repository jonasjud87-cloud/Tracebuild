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
  | "globe";

export type PortalSection = {
  slug: string;
  label: string;
  icon: PortalIconName;
  hint: string;
};

export const PORTAL_SECTIONS: PortalSection[] = [
  { slug: "projekte", label: "Projekte", icon: "folder", hint: "Hier verwalten wir künftig alle Projekte von TRACEBUILD." },
  { slug: "aufgaben", label: "Aufgaben", icon: "check", hint: "Aufgaben für das Team, mit Zuständigkeit und Fälligkeit." },
  { slug: "team", label: "Team", icon: "users", hint: "Mitglieder, Rollen und Zugriffe." },
  { slug: "agents", label: "Agents", icon: "sparkle", hint: "KI-Unterstützung für unsere Aufgaben." },
  { slug: "dokumente", label: "Dokumente", icon: "file", hint: "Pläne, Normen und Unterlagen an einem Ort." },
  { slug: "finanzen", label: "Finanzen", icon: "finance", hint: "Übersicht über Kosten und Einnahmen." },
  { slug: "analysen", label: "Analysen", icon: "chart", hint: "Auswertungen zu Nutzung und Entwicklung." },
  { slug: "termine", label: "Termine", icon: "calendar", hint: "Gemeinsame Termine und Fristen." },
  { slug: "einstellungen", label: "Einstellungen", icon: "settings", hint: "Einstellungen für das Unternehmensportal." },
];

export const PORTAL_MAIN_NAV = ["projekte", "aufgaben", "team", "agents", "dokumente", "finanzen", "analysen"];

export function findPortalSection(slug: string): PortalSection | undefined {
  return PORTAL_SECTIONS.find((s) => s.slug === slug);
}
