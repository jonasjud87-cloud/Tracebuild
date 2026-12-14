// Gesamte Struktur des Adminportals: Seitenleiste und Suche (Ctrl+K) lesen dieselbe Liste.
export type NavEntry = { label: string; href: string };
export type NavArea = { label: string; icon: string; items: NavEntry[] };

export const OVERVIEW: NavEntry = { label: "Cockpit", href: "/admin" };
export const OVERVIEW_ICON = "M3 10.5L12 3l9 7.5M5 9.5V20h5v-6h4v6h5V9.5";

export const AREAS: NavArea[] = [
  {
    label: "Analysen",
    icon: "M4 4v16h16M8 15l3-4 3 2 5-6",
    items: [
      { label: "Laufend", href: "/admin/analyses#laufend" },
      { label: "Fehlgeschlagen", href: "/admin/analyses#fehlgeschlagen" },
      { label: "Teuer", href: "/admin/analyses#teuer" },
      { label: "Alle Analysen", href: "/admin/analyses#alle" },
    ],
  },
  {
    label: "Kunden",
    icon: "M9 11.2a3.2 3.2 0 100-6.4 3.2 3.2 0 000 6.4zM3 19c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5M16 5.2a3 3 0 010 5.6M18 14c1.8.7 3 2.3 3 5",
    items: [
      { label: "Organisationen", href: "/admin/manage?view=Betrieb" },
      { label: "Nutzer", href: "/admin/manage?view=Support" },
      { label: "Kosten und Abrechnung", href: "/admin/manage?view=Finanzen" },
    ],
  },
  {
    label: "Normen",
    icon: "M6 3.5h12a1 1 0 011 1V21l-7-3.5L5 21V4.5a1 1 0 011-1zM9 8h6M9 11.5h6",
    items: [
      { label: "Bibliothek", href: "/admin/norms#bibliothek" },
      { label: "Rechtsquellen", href: "/admin/norms#norm-watch" },
      { label: "Normen der Organisationen", href: "/admin/norms#organisationen" },
    ],
  },
  {
    label: "ÖREB-Importe",
    icon: "M7 3.5h7l4 4V20.5H7zM14 3.5v4h4M10 12h5M10 15.5h5",
    items: [
      { label: "Ablauf und Stand", href: "/admin/oereb-imports#uebersicht" },
      { label: "Dokumente", href: "/admin/oereb-imports#dokumente" },
      { label: "Filterregeln", href: "/admin/oereb-imports#filterregeln" },
      { label: "Themen-Zuordnung", href: "/admin/oereb-imports#zuordnung" },
    ],
  },
  {
    label: "Kommunikation",
    icon: "M4 10v4h3l7 4V6L7 10H4zM17.5 9.5a3.5 3.5 0 010 5",
    items: [
      { label: "Ankündigungen", href: "/admin/announcements" },
      { label: "Offene Meldungen", href: "/admin/alerts#offen" },
      { label: "Archivierte Meldungen", href: "/admin/alerts#archiv" },
    ],
  },
  {
    label: "System",
    icon: "M3 12h4l2.5-6 4 12 2.5-6H21",
    items: [
      { label: "Tools und Dienste", href: "/admin/tools" },
      { label: "Audit-Log", href: "/admin/audit" },
    ],
  },
];

export const ALL_PAGES = [
  { ...OVERVIEW, area: "Start" },
  ...AREAS.flatMap((a) => a.items.map((i) => ({ ...i, area: a.label }))),
];

export function splitHref(href: string) {
  const url = new URL(href, "http://x");
  return { path: url.pathname, view: url.searchParams.get("view"), hash: url.hash };
}
