/** Datenbankzeilen → DTOs der API. Rein. Blindheit wird hier serverseitig durchgesetzt. */
import { raterLabel } from "./raters";
import { visibleRatings, type StoredRating } from "./ratings";
import { leaseExpired } from "./tick";
import type { AiAssessment, Evidence, IdeaCard, IdeaDetail, IdeaPlan, IdeaSource, IdeaStatus, PlanStage, Region, RoutedReason, RunView, Segment } from "./types";
import type { RunRow } from "./store-types";

export type IdeaRow = {
  id: string;
  title: string;
  summary: string | null;
  target_group: string | null;
  why_now: string | null;
  segment: Segment | null;
  region: Region | null;
  ai_assessment: unknown;
  status: IdeaStatus;
  round: number;
  mentions: number;
  routed_reason: RoutedReason | null;
  routed_at: string | null;
  archive_note: string | null;
  product_id: string | null;
  created_at: string;
};

export const IDEA_COLUMNS =
  "id, title, summary, target_group, why_now, segment, region, ai_assessment, status, round, mentions, routed_reason, routed_at, archive_note, product_id, created_at";

export type RatingRow = {
  idea_id: string;
  round: number;
  person_key: string;
  problem: number;
  markt: number;
  machbarkeit: number;
  comment: string | null;
  joker: boolean;
};

export const RATING_COLUMNS = "idea_id, round, person_key, problem, markt, machbarkeit, comment, joker";

export type PlanDbRow = {
  stage: PlanStage;
  plan: IdeaPlan | null;
  error: string | null;
  attempts: number;
  lease_until: string | null;
  research_urls: string[] | null;
  updated_at: string;
};

export function readAi(v: unknown): AiAssessment | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  const n = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? x : null);
  const p = n(o.problem);
  const m = n(o.markt);
  const f = n(o.machbarkeit);
  if (p === null || m === null || f === null) return null;
  return { problem: p, markt: m, machbarkeit: f, begruendung: typeof o.begruendung === "string" ? o.begruendung : "" };
}

export function toCard(r: IdeaRow, ratings: readonly RatingRow[], evidenceCount: number, viewerKey: string | null): IdeaCard {
  return {
    id: r.id,
    title: r.title,
    summary: r.summary ?? "",
    targetGroup: r.target_group ?? "",
    whyNow: r.why_now ?? "",
    segment: r.segment,
    region: r.region,
    ai: readAi(r.ai_assessment),
    status: r.status,
    round: r.round,
    mentions: r.mentions,
    evidenceCount,
    routedReason: r.routed_reason,
    createdAt: r.created_at,
    myRated: viewerKey !== null && ratings.some((x) => x.idea_id === r.id && x.round === r.round && x.person_key === viewerKey),
  };
}

const toStored = (r: RatingRow): StoredRating => ({
  personKey: r.person_key,
  label: raterLabel(r.person_key),
  problem: r.problem,
  markt: r.markt,
  machbarkeit: r.machbarkeit,
  comment: r.comment,
  joker: r.joker,
});

export function toDetail(a: {
  row: IdeaRow;
  ratings: readonly RatingRow[];
  evidence: readonly { source: IdeaSource; url: string; title: string; mentions: number }[];
  plan: PlanDbRow | null;
  productSlug: string | null;
  viewerKey: string | null;
  jokersUsed: number;
  now: Date;
}): IdeaDetail {
  const current = a.ratings.filter((r) => r.idea_id === a.row.id && r.round === a.row.round);
  const mine = a.viewerKey ? current.find((r) => r.person_key === a.viewerKey) : undefined;
  const evidence: Evidence[] = a.evidence.map((e) => ({ source: e.source, url: e.url, title: e.title, mentions: e.mentions }));
  return {
    ...toCard(a.row, current, evidence.length, a.viewerKey),
    evidence,
    ratings: visibleRatings(current.map(toStored), a.viewerKey, a.row.status),
    archiveNote: a.row.status === "neu" ? null : a.row.archive_note,
    routedAt: a.row.routed_at,
    productSlug: a.productSlug,
    plan: a.plan
      ? {
          stage: a.plan.stage,
          error: a.plan.error,
          attempts: a.plan.attempts,
          leaseExpired: leaseExpired(a.plan.lease_until, a.now),
          plan: a.plan.plan,
          researchUrls: a.plan.research_urls ?? [],
          updatedAt: a.plan.updated_at,
        }
      : null,
    jokersUsed: a.jokersUsed,
    myRating: mine ? { problem: mine.problem, markt: mine.markt, machbarkeit: mine.machbarkeit, comment: mine.comment ?? "", joker: mine.joker } : null,
  };
}

export function toRunView(r: RunRow | null): RunView | null {
  if (!r) return null;
  return {
    id: r.id,
    kind: r.kind,
    stage: r.stage,
    status: r.status,
    counts: r.counts ?? {},
    note: r.note,
    error: r.error,
    createdAt: r.created_at,
    finishedAt: r.finished_at,
  };
}

/** Kosten je Stufe und gesamt (Reserve zählt, solange die Abrechnung fehlt). */
export function sumCosts(rows: readonly { kind: string; cost_usd: number | string | null; reserved_usd: number | string }[]): { total: number; byKind: Record<string, number> } {
  const byKind: Record<string, number> = {};
  let total = 0;
  for (const r of rows) {
    const v = Number(r.cost_usd ?? r.reserved_usd);
    if (!Number.isFinite(v)) continue;
    byKind[r.kind] = (byKind[r.kind] ?? 0) + v;
    total += v;
  }
  return { total: Math.round(total * 10_000) / 10_000, byKind };
}

/** Wie UUID_RE in lib/norm-watch/deps.ts; hier eigen, damit die Routen nicht pdf-text mitladen. */
export const IDEA_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
