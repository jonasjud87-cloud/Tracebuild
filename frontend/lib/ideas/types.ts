/** Typen und Beschriftungen des Ideen-Radars. Rein, ohne Next und SDK. */

export type IdeaStatus =
  | "neu"
  | "backlog"
  | "bereit_zur_ausarbeitung"
  | "ausarbeitung"
  | "plan_fertig"
  | "uebernommen"
  | "archiviert";

export const IDEA_STATUSES: readonly IdeaStatus[] = [
  "neu",
  "backlog",
  "bereit_zur_ausarbeitung",
  "ausarbeitung",
  "plan_fertig",
  "uebernommen",
  "archiviert",
];

export type IdeaSource = "hn" | "reddit" | "stackexchange" | "gnews" | "websearch";
export const IDEA_SOURCES: readonly IdeaSource[] = ["hn", "reddit", "stackexchange", "gnews", "websearch"];

export type RunStage = "sammeln" | "vorfiltern" | "verdichten" | "fertig";
export type RunStatus = "laeuft" | "fertig" | "fehler";
export type PlanStage = "recherche" | "plan" | "fertig" | "fehler";
export type RoutedReason = "joker" | "hoch" | "tief" | "mittel";
export type Segment = "b2b" | "b2c" | "beide";
export type Region = "ch" | "dach" | "international";
export type PersonKey = "jonas" | "livio";

export const IDEA_STATUS_LABELS: Record<IdeaStatus, string> = {
  neu: "Neu",
  backlog: "Bewertet/Backlog",
  bereit_zur_ausarbeitung: "In Ausarbeitung",
  ausarbeitung: "In Ausarbeitung",
  plan_fertig: "Onepager fertig",
  uebernommen: "Übernommen",
  archiviert: "Archiv",
};

export const SOURCE_LABELS: Record<IdeaSource, string> = {
  hn: "Hacker News",
  reddit: "Reddit",
  stackexchange: "Stack Exchange",
  gnews: "Google News",
  websearch: "Websuche",
};

export const SEGMENT_LABELS: Record<Segment, string> = { b2b: "B2B", b2c: "B2C", beide: "B2B und B2C" };
export const REGION_LABELS: Record<Region, string> = { ch: "Schweiz", dach: "DACH", international: "International" };
export const ROUTED_LABELS: Record<RoutedReason, string> = {
  joker: "Joker gesetzt",
  hoch: "Hoch bewertet",
  tief: "Tief bewertet, archiviert",
  mittel: "Mittel bewertet, Backlog",
};

export type PipelineColumn = { key: string; label: string; statuses: IdeaStatus[] };

/** Spalten der Pipeline. «bereit» und «läuft» teilen sich eine Spalte, unterschieden per Badge. */
export const PIPELINE_COLUMNS: readonly PipelineColumn[] = [
  { key: "neu", label: "Neu", statuses: ["neu"] },
  { key: "backlog", label: "Bewertet/Backlog", statuses: ["backlog"] },
  { key: "ausarbeitung", label: "In Ausarbeitung", statuses: ["bereit_zur_ausarbeitung", "ausarbeitung"] },
  { key: "plan_fertig", label: "Onepager fertig", statuses: ["plan_fertig"] },
  { key: "uebernommen", label: "Übernommen", statuses: ["uebernommen"] },
  { key: "archiviert", label: "Archiv", statuses: ["archiviert"] },
];

export type AiAssessment = { problem: number; markt: number; machbarkeit: number; begruendung: string };

export type IdeaCard = {
  id: string;
  title: string;
  summary: string;
  targetGroup: string;
  whyNow: string;
  segment: Segment | null;
  region: Region | null;
  ai: AiAssessment | null;
  status: IdeaStatus;
  round: number;
  mentions: number;
  evidenceCount: number;
  routedReason: RoutedReason | null;
  createdAt: string;
  /** Hat die eigene Person in der laufenden Runde schon gestimmt? */
  myRated: boolean;
};

export type Evidence = { source: IdeaSource; url: string; title: string; mentions: number };

export type RatingScores = { problem: number; markt: number; machbarkeit: number };

/** Blind gefiltert: Noten und Kommentar nur, wenn der Betrachter sie sehen darf. */
export type RatingView = {
  personKey: string;
  label: string;
  rated: true;
  scores: RatingScores | null;
  comment: string | null;
  joker: boolean | null;
  mine: boolean;
};

export type Competitor = { name: string; url: string | null; unbestaetigt: boolean; beschreibung: string };

/** Onepager einer Idee (Spalte `plan`). Kurz: höchstens 5 Features und 5 Konkurrenten. */
export type IdeaPlan = {
  problem: string;
  zielgruppe: string;
  loesung: string;
  features: string[];
  konkurrenz: Competitor[];
  monetarisierung: string;
  groesstes_risiko: string;
  naechster_schritt: string;
};

export type PlanView = {
  stage: PlanStage;
  error: string | null;
  attempts: number;
  leaseExpired: boolean;
  plan: IdeaPlan | null;
  researchUrls: string[];
  updatedAt: string;
};

export type IdeaDetail = IdeaCard & {
  evidence: Evidence[];
  ratings: RatingView[];
  archiveNote: string | null;
  routedAt: string | null;
  productSlug: string | null;
  plan: PlanView | null;
  jokersUsed: number;
  myRating: (RatingScores & { comment: string; joker: boolean }) | null;
};

export type SourcesToggle = Record<IdeaSource, boolean>;

export type IdeaSettings = {
  profileText: string;
  keywords: string[];
  subreddits: string[];
  seSites: string[];
  sources: SourcesToggle;
  highThreshold: number;
  lowThreshold: number;
  autoElaborate: boolean;
  monthlyBudgetUsd: number | null;
  ideasPerRun: number;
};

export type RunView = {
  id: string;
  kind: "cron" | "manuell";
  stage: RunStage;
  status: RunStatus;
  counts: Record<string, number>;
  note: string | null;
  error: string | null;
  createdAt: string;
  finishedAt: string | null;
};

export type Me = { canRate: boolean; personKey: string | null; isAdmin: boolean };

/** Antwort der Detail-Route: Idee plus Rechte des Betrachters. */
export type IdeaDetailView = IdeaDetail & { me: Me };
export type BudgetView = { set: boolean; spent: number; limit: number | null };

export type RadarSummary = {
  ideas: IdeaCard[];
  me: Me;
  budget: BudgetView;
  lastRun: RunView | null;
  jokersUsed: number;
};

export type SettingsView = {
  settings: IdeaSettings;
  canEdit: boolean;
  monthCost: number;
  costByKind: Record<string, number>;
  lastRun: RunView | null;
  redditConfigured: boolean;
};
