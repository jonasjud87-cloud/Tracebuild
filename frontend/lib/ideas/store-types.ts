/** Schnittstelle zur Datenbank für Lauf und Ausarbeitung. Implementierung in store.ts, Attrappe in Tests. */
import type { NormalizedSignal } from "./sources/collect";
import type { AiAssessment, IdeaPlan, IdeaSettings, IdeaSource, IdeaStatus, PlanStage, Region, RunStage, RunStatus, Segment } from "./types";

export type RunRow = {
  id: string;
  kind: "cron" | "manuell";
  week_start: string;
  stage: RunStage;
  status: RunStatus;
  lease_id: string | null;
  lease_until: string | null;
  counts: Record<string, number>;
  note: string | null;
  error: string | null;
  created_at: string;
  finished_at: string | null;
};

export type RunPatch = Partial<Pick<RunRow, "stage" | "status" | "counts" | "note" | "error" | "finished_at">>;

export type SignalRow = { id: string; source: IdeaSource; url: string; title: string; snippet: string | null };
export type EvidenceInput = { source: IdeaSource; url: string; title: string };

export type NewIdea = {
  title: string;
  summary: string;
  target_group: string;
  why_now: string;
  segment: Segment | null;
  region: Region | null;
  ai_assessment: AiAssessment;
  title_key: string;
};

export type PlanRow = {
  id: string;
  idea_id: string;
  stage: PlanStage;
  research_text: string | null;
  research_urls: string[];
  research_partial: ResearchPartial | null;
  plan: IdeaPlan | null;
  error: string | null;
  attempts: number;
  lease_id: string | null;
  lease_until: string | null;
};

/**
 * Bezahlter Inhalt einer Recherche, die nach pause_turn angehalten wurde. Prompt und Inhalt gehen unverändert
 * zurück, weil Thinking-Blöcke an den Verlauf gebunden sind. Inhalt als JSON-Text: jsonb würde Schlüssel umsortieren.
 */
export type ResearchPartial = { system: string; user: string; contentJson: string; pauses: number };

export type WeekRun = Pick<RunRow, "kind" | "status" | "note">;

export type PlanPatch = Partial<Pick<PlanRow, "stage" | "research_text" | "research_urls" | "research_partial" | "plan" | "error" | "attempts">>;

export type IdeaForPlan = {
  id: string;
  title: string;
  summary: string | null;
  target_group: string | null;
  why_now: string | null;
  segment: Segment | null;
  region: Region | null;
  status: IdeaStatus;
};

export interface IdeaStore {
  loadSettings(): Promise<IdeaSettings>;

  insertRun(kind: "cron" | "manuell", weekStart: string, userId: string | null): Promise<{ id: string } | "conflict">;
  activeRun(): Promise<RunRow | null>;
  /** Läufe einer Woche, egal welche Art; Auswertung in tick.ts. */
  runsOfWeek(weekStart: string): Promise<WeekRun[]>;
  /** Neu angelegte plus wiederbelebte Ideen aller Läufe dieser Woche, auch abgebrochener. */
  countWeekIdeas(weekStart: string): Promise<number>;
  /** Bedingtes Update: nur wenn laufend und Lease frei oder abgelaufen. */
  claimRun(runId: string, leaseId: string, leaseUntil: string, now: string): Promise<RunRow | null>;
  updateRun(runId: string, leaseId: string, patch: RunPatch): Promise<void>;
  releaseRun(runId: string, leaseId: string): Promise<void>;

  saveSignals(runId: string, signals: readonly NormalizedSignal[], now: string): Promise<{ inserted: number; updated: number }>;
  purgeSignals(before: string): Promise<void>;
  loadRunSignals(runId: string, onlyKept: boolean): Promise<SignalRow[]>;
  setPrefilter(runId: string, keep: ReadonlyMap<string, string>): Promise<void>;

  loadExistingIdeas(since: string, limit: number): Promise<{ id: string; title: string; status: IdeaStatus }[]>;
  loadNegatives(limit: number): Promise<{ title: string; archive_note: string | null }[]>;
  createIdea(runId: string, idea: NewIdea, evidence: readonly EvidenceInput[]): Promise<void>;
  /** Nur wenn Status noch backlog: neue Runde, Status neu. */
  reviveIdea(ideaId: string, runId: string, evidence: readonly EvidenceInput[], now: string): Promise<boolean>;
  attachEvidence(ideaId: string, runId: string, evidence: readonly EvidenceInput[]): Promise<void>;

  /** Atomar: bereit_zur_ausarbeitung → ausarbeitung, Plan anlegen oder zurücksetzen. false, wenn der Status nicht passte. */
  requestElaboration(ideaId: string, userId: string | null): Promise<boolean>;
  openPlans(): Promise<{ idea_id: string; lease_until: string | null }[]>;
  claimPlan(ideaId: string, leaseId: string, leaseUntil: string, now: string): Promise<PlanRow | null>;
  updatePlan(ideaId: string, leaseId: string, patch: PlanPatch): Promise<void>;
  releasePlan(ideaId: string, leaseId: string): Promise<void>;
  loadIdeaForPlan(ideaId: string): Promise<{ idea: IdeaForPlan; evidence: { title: string }[] } | null>;
  /** Bedingter Statuswechsel der Idee. */
  setIdeaStatus(ideaId: string, from: IdeaStatus, to: IdeaStatus): Promise<boolean>;
}
