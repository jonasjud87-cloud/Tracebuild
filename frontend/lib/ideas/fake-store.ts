/** Speicher-Attrappe von IdeaStore für Tests. Prüft keine Sperren von Postgres, nur die Bedingungen. */
import { DEFAULT_SOURCES } from "./settings";
import type { NormalizedSignal } from "./sources/collect";
import type { EvidenceInput, IdeaForPlan, IdeaStore, NewIdea, PlanPatch, PlanRow, RunPatch, RunRow, SignalRow } from "./store-types";
import type { IdeaSettings, IdeaStatus } from "./types";

export type FakeIdea = IdeaForPlan & { round: number; mentions: number; revived_at: string | null; created_at: string };
export type FakeSignal = SignalRow & { run_id: string | null; url_key: string; prefilter: "behalten" | "verworfen" | null; seen_count: number; last_seen_at: string };

export const TEST_SETTINGS: IdeaSettings = {
  profileText: "Profil",
  keywords: ["KMU"],
  subreddits: [],
  seSites: [],
  sources: { ...DEFAULT_SOURCES, reddit: false },
  highThreshold: 8,
  lowThreshold: 4,
  autoElaborate: false,
  monthlyBudgetUsd: 20,
  ideasPerRun: 10,
};

let seq = 0;
const id = (p: string) => `${p}${++seq}`;

export function fakeStore(settings: IdeaSettings = TEST_SETTINGS) {
  const db = {
    settings: { ...settings },
    runs: [] as RunRow[],
    signals: [] as FakeSignal[],
    ideas: [] as FakeIdea[],
    evidence: [] as Array<EvidenceInput & { idea_id: string; run_id: string; mentions: number }>,
    plans: [] as PlanRow[],
    /** Lauf je angelegter oder wiederbelebter Idee. */
    ideaRuns: [] as string[],
  };
  const free = (leaseUntil: string | null, now: string) => !leaseUntil || leaseUntil < now;
  const addEvidence = (ideaId: string, runId: string, ev: readonly EvidenceInput[]) => {
    for (const e of ev) {
      const prev = db.evidence.find((x) => x.idea_id === ideaId && x.url === e.url);
      if (prev) prev.mentions++;
      else db.evidence.push({ ...e, idea_id: ideaId, run_id: runId, mentions: 1 });
    }
  };

  const store: IdeaStore = {
    async loadSettings() {
      return { ...db.settings };
    },
    async insertRun(kind, weekStart) {
      if (db.runs.some((r) => r.status === "laeuft")) return "conflict";
      if (kind === "cron" && db.runs.some((r) => r.kind === "cron" && r.week_start === weekStart)) return "conflict";
      const r: RunRow = { id: id("run"), kind, week_start: weekStart, stage: "sammeln", status: "laeuft", lease_id: null, lease_until: null, counts: {}, note: null, error: null, created_at: new Date().toISOString(), finished_at: null };
      db.runs.push(r);
      return { id: r.id };
    },
    async activeRun() {
      return db.runs.find((r) => r.status === "laeuft") ?? null;
    },
    async runsOfWeek(weekStart) {
      return db.runs.filter((r) => r.week_start === weekStart);
    },
    async countWeekIdeas(weekStart) {
      return db.ideaRuns.filter((rid) => db.runs.some((r) => r.id === rid && r.week_start === weekStart)).length;
    },
    async claimRun(runId, leaseId, leaseUntil, now) {
      const r = db.runs.find((x) => x.id === runId && x.status === "laeuft" && free(x.lease_until, now));
      if (!r) return null;
      r.lease_id = leaseId;
      r.lease_until = leaseUntil;
      return { ...r, counts: { ...r.counts } };
    },
    async updateRun(runId, leaseId, patch: RunPatch) {
      const r = db.runs.find((x) => x.id === runId && x.lease_id === leaseId);
      if (r) Object.assign(r, patch);
    },
    async releaseRun(runId, leaseId) {
      const r = db.runs.find((x) => x.id === runId && x.lease_id === leaseId);
      if (r) {
        r.lease_id = null;
        r.lease_until = null;
      }
    },
    async saveSignals(runId, signals: readonly NormalizedSignal[], now) {
      let inserted = 0;
      let updated = 0;
      for (const s of signals) {
        const prev = db.signals.find((x) => x.url_key === s.urlKey);
        if (prev) {
          prev.seen_count++;
          prev.last_seen_at = now;
          prev.run_id = runId;
          prev.prefilter = null;
          updated++;
        } else {
          db.signals.push({ id: id("sig"), run_id: runId, url_key: s.urlKey, source: s.source, url: s.url, title: s.title, snippet: s.snippet, prefilter: null, seen_count: 1, last_seen_at: now });
          inserted++;
        }
      }
      return { inserted, updated };
    },
    async purgeSignals(before) {
      db.signals = db.signals.filter((s) => s.last_seen_at >= before);
    },
    async loadRunSignals(runId, onlyKept) {
      return db.signals.filter((s) => s.run_id === runId && (!onlyKept || s.prefilter === "behalten")).map(({ id: sid, source, url, title, snippet }) => ({ id: sid, source, url, title, snippet }));
    },
    async setPrefilter(runId, keep) {
      for (const s of db.signals) if (s.run_id === runId) s.prefilter = keep.has(s.id) ? "behalten" : "verworfen";
    },
    async loadExistingIdeas() {
      return db.ideas.map((i) => ({ id: i.id, title: i.title, status: i.status }));
    },
    async loadNegatives() {
      return db.ideas.filter((i) => i.status === "archiviert").map((i) => ({ title: i.title, archive_note: null }));
    },
    async createIdea(runId, idea: NewIdea, evidence) {
      const row: FakeIdea = { id: id("idea"), title: idea.title, summary: idea.summary, target_group: idea.target_group, why_now: idea.why_now, segment: idea.segment, region: idea.region, status: "neu", round: 1, mentions: evidence.length, revived_at: null, created_at: new Date().toISOString() };
      db.ideas.push(row);
      db.ideaRuns.push(runId);
      addEvidence(row.id, runId, evidence);
    },
    async reviveIdea(ideaId, runId, evidence, now) {
      const i = db.ideas.find((x) => x.id === ideaId && x.status === "backlog");
      if (!i) return false;
      i.status = "neu";
      i.round++;
      i.revived_at = now;
      db.ideaRuns.push(runId);
      i.mentions += evidence.length;
      addEvidence(ideaId, runId, evidence);
      return true;
    },
    async attachEvidence(ideaId, runId, evidence) {
      const i = db.ideas.find((x) => x.id === ideaId);
      if (i) i.mentions += evidence.length;
      addEvidence(ideaId, runId, evidence);
    },
    async requestElaboration(ideaId, _userId) {
      const i = db.ideas.find((x) => x.id === ideaId && x.status === "bereit_zur_ausarbeitung");
      if (!i) return false;
      i.status = "ausarbeitung";
      const p = db.plans.find((x) => x.idea_id === ideaId);
      if (!p) db.plans.push({ id: id("plan"), idea_id: ideaId, stage: "recherche", research_text: null, research_urls: [], research_partial: null, plan: null, error: null, attempts: 0, lease_id: null, lease_until: null });
      else {
        if (p.stage === "fehler" || p.stage === "fertig") Object.assign(p, { stage: "recherche", research_text: null, research_urls: [], research_partial: null, plan: null });
        Object.assign(p, { error: null, attempts: 0 });
      }
      return true;
    },
    async openPlans() {
      return db.plans
        .filter((p) => (p.stage === "recherche" || p.stage === "plan") && db.ideas.some((i) => i.id === p.idea_id && i.status === "ausarbeitung"))
        .map((p) => ({ idea_id: p.idea_id, lease_until: p.lease_until }));
    },
    async claimPlan(ideaId, leaseId, leaseUntil, now) {
      const p = db.plans.find((x) => x.idea_id === ideaId && (x.stage === "recherche" || x.stage === "plan") && free(x.lease_until, now));
      if (!p) return null;
      p.lease_id = leaseId;
      p.lease_until = leaseUntil;
      return { ...p };
    },
    async updatePlan(ideaId, leaseId, patch: PlanPatch) {
      const p = db.plans.find((x) => x.idea_id === ideaId && x.lease_id === leaseId);
      if (p) Object.assign(p, patch);
    },
    async releasePlan(ideaId, leaseId) {
      const p = db.plans.find((x) => x.idea_id === ideaId && x.lease_id === leaseId);
      if (p) {
        p.lease_id = null;
        p.lease_until = null;
      }
    },
    async loadIdeaForPlan(ideaId) {
      const i = db.ideas.find((x) => x.id === ideaId);
      if (!i) return null;
      return { idea: { ...i }, evidence: db.evidence.filter((e) => e.idea_id === ideaId).map((e) => ({ title: e.title })) };
    },
    async setIdeaStatus(ideaId, from: IdeaStatus, to: IdeaStatus) {
      const i = db.ideas.find((x) => x.id === ideaId && x.status === from);
      if (!i) return false;
      i.status = to;
      return true;
    },
  };
  return { store, db };
}
