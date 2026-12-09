export type ProductPhase = "idee" | "entwicklung" | "beta" | "live" | "pausiert";
export type MilestoneStatus = "geplant" | "in_arbeit" | "erledigt";
export type LinkKind = "app" | "admin" | "website" | "repo" | "doc" | "other";

export const PHASES: { value: ProductPhase; label: string }[] = [
  { value: "idee", label: "Idee" },
  { value: "entwicklung", label: "In Entwicklung" },
  { value: "beta", label: "Beta / Pilot" },
  { value: "live", label: "Live" },
  { value: "pausiert", label: "Pausiert" },
];

export const MILESTONE_STATUS: { value: MilestoneStatus; label: string }[] = [
  { value: "geplant", label: "Geplant" },
  { value: "in_arbeit", label: "In Arbeit" },
  { value: "erledigt", label: "Erledigt" },
];

export const LINK_KINDS: { value: LinkKind; label: string }[] = [
  { value: "app", label: "Anwendung" },
  { value: "admin", label: "Adminportal" },
  { value: "website", label: "Website" },
  { value: "repo", label: "Code / Repository" },
  { value: "doc", label: "Dokument" },
  { value: "other", label: "Sonstiges" },
];

export type Product = {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  phase: ProductPhase;
  version: string;
  metricsSource: "architect" | null;
  appUrl: string;
  adminUrl: string;
  websiteUrl: string;
  sort: number;
};

export type Milestone = { id: string; title: string; description: string; status: MilestoneStatus; dueDate: string | null; sort: number; doneAt: string | null };
export type Release = { id: string; version: string; title: string; notes: string; releasedAt: string };
export type ProductLink = { id: string; label: string; url: string; kind: LinkKind; sort: number };
export type ProductMember = { id: string; userId: string; role: string; name: string; email: string; color: string; initials: string };

export type ProductSummary = Product & {
  milestonesOpen: number;
  milestonesDone: number;
  nextMilestone: { title: string; dueDate: string | null } | null;
  upcoming: { id: string; title: string; dueDate: string | null; status: MilestoneStatus }[];
  lastRelease: { version: string; releasedAt: string } | null;
  team: { userId: string; name: string; color: string; initials: string; role: string }[];
};

export type ProductDetail = {
  product: Product;
  milestones: Milestone[];
  releases: Release[];
  links: ProductLink[];
  members: ProductMember[];
  canEdit: boolean;
  isAdmin: boolean;
  team: { id: string; name: string; email: string }[];
};

export type ProductMetrics = {
  generatedAt: string;
  analyses30d: { value: number; prev: number; changePct: number | null };
  activeOrgs: { value: number; prev: number; changePct: number | null };
  activeUsers: number;
  series: { date: string; count: number }[];
  cost: { valueChf: number | null; valueUsd: number; prevUsd: number; changePct: number | null; monthLabel: string } | null;
  latest: { id: string; projectName: string; orgName: string; status: string; createdAt: string; findings: number | null }[] | null;
  unavailable: boolean;
};

export type AdminLink = { label: string; hint: string; href: string };

export const ARCHITECT_ADMIN_LINKS: AdminLink[] = [
  { label: "Übersicht", hint: "Kennzahlen, Kosten, letzte Analysen", href: "/admin" },
  { label: "Analysen", hint: "Alle Analysen und Fehler", href: "/admin/analyses" },
  { label: "Betrieb", hint: "Organisationen und Nutzer verwalten", href: "/admin/manage?view=Betrieb" },
  { label: "Support", hint: "Anfragen und Hilfe", href: "/admin/manage?view=Support" },
  { label: "Finanzen", hint: "Rechnungen und Kosten", href: "/admin/manage?view=Finanzen" },
  { label: "Normen", hint: "Normen und Abgleich", href: "/admin/norms" },
  { label: "ÖREB-Importe", hint: "Geodaten-Importe", href: "/admin/oereb-imports" },
  { label: "Ankündigungen", hint: "Mitteilungen an Kunden", href: "/admin/announcements" },
  { label: "Werkzeuge", hint: "Betriebs-Tools", href: "/admin/tools" },
  { label: "Alerts", hint: "Warnungen und Störungen", href: "/admin/alerts" },
  { label: "Audit-Log", hint: "Protokoll der Aktionen", href: "/admin/audit" },
];
