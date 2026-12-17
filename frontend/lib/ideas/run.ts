/**
 * Wöchentlicher Lauf als Zustandsmaschine: sammeln → vorfiltern → verdichten → fertig.
 * Jede Stufe wird sofort gespeichert und startet nur mit genug Restzeit. Fortgesetzt wird über den
 * täglichen Tick oder den Admin-Knopf, nie per Selbstaufruf. Ohne Next.
 */
import { newDataBoundary } from "@/lib/analysis-reference";
import { planMerge, type ExistingIdea } from "./merge";
import { callIdeaModel, estimateTokens, type ModelDeps } from "./model";
import { titleKey } from "./normalize";
import { parseJsonText, parsePrefilter, parseSynth, type ParsedIdea } from "./parse";
import { IDEA_MODELS } from "./pricing";
import { buildPrefilterPrompt, buildSynthPrompt, type PromptSignal } from "./prompts";
import { PREFILTER_FORMAT, SYNTH_FORMAT } from "./schemas";
import { collectFree, normalizeSignals } from "./sources/collect";
import type { SourceDeps } from "./sources/types";
import { fetchWebsearch } from "./sources/websearch";
import type { EvidenceInput, IdeaStore, RunPatch, RunRow, SignalRow } from "./store-types";
import { canStart, cronSettled, LEASE_MS, weekStartZurich, weekSucceeded } from "./tick";
import type { IdeaSettings } from "./types";

export type RunDeps = { store: IdeaStore; model: ModelDeps; sources: SourceDeps; nowMs: () => number; newId: () => string };

export const PREFILTER_CHUNK = 150;
export const SIGNAL_RETENTION_DAYS = 90;
const EXISTING_MONTHS = 12;
const EXISTING_LIMIT = 200;
const NEGATIVES_LIMIT = 30;

export async function startRun(
  deps: Pick<RunDeps, "store" | "nowMs">,
  kind: "cron" | "manuell",
  userId: string | null,
): Promise<{ ok: true; runId: string } | { ok: false; reason: "conflict" | "woche_erledigt" }> {
  const week = weekStartZurich(new Date(deps.nowMs()));
  const runs = await deps.store.runsOfWeek(week);
  // 10 Ideen pro Woche: ein erfolgreicher Lauf, egal welcher Art, ist die Runde dieser Woche.
  if (kind === "cron" ? cronSettled(runs) : weekSucceeded(runs)) return { ok: false, reason: "woche_erledigt" };
  const r = await deps.store.insertRun(kind, week, userId);
  return r === "conflict" ? { ok: false, reason: "conflict" } : { ok: true, runId: r.id };
}

export type AdvanceResult = { status: "busy" } | { status: "paused"; stage: RunRow["stage"] } | { status: "done"; note: string | null } | { status: "error"; error: string };

const iso = (ms: number) => new Date(ms).toISOString();

function evidenceOf(idea: ParsedIdea, byRef: ReadonlyMap<string, SignalRow>): EvidenceInput[] {
  return idea.signalIds
    .map((ref) => byRef.get(ref))
    .filter((s): s is SignalRow => Boolean(s))
    .map((s) => ({ source: s.source, url: s.url, title: s.title }));
}

const promptSignals = (rows: readonly SignalRow[]): PromptSignal[] => rows.map((s, i) => ({ ref: `s${i + 1}`, source: s.source, title: s.title, snippet: s.snippet }));

export async function advanceRun(deps: RunDeps, runId: string, deadline: number): Promise<AdvanceResult> {
  const { store } = deps;
  const leaseId = deps.newId();
  const now = deps.nowMs();
  const run = await store.claimRun(runId, leaseId, iso(now + LEASE_MS), iso(now));
  if (!run) return { status: "busy" };

  let stage = run.stage;
  let counts: Record<string, number> = { ...run.counts };
  const save = (patch: RunPatch) => store.updateRun(runId, leaseId, patch);
  const finish = async (note: string | null): Promise<AdvanceResult> => {
    await save({ stage: "fertig", status: "fertig", note, counts, finished_at: iso(deps.nowMs()) });
    return { status: "done", note };
  };
  const fail = async (error: string): Promise<AdvanceResult> => {
    await save({ status: "fehler", error: error.slice(0, 500), counts, finished_at: iso(deps.nowMs()) });
    return { status: "error", error };
  };

  try {
    const settings: IdeaSettings = await store.loadSettings();
    const noBudget = settings.monthlyBudgetUsd === null;
    // Ein abgebrochener Lauf dieser Woche kann schon Ideen gespeichert haben: nur den Rest zulassen.
    const remaining = settings.ideasPerRun - (await store.countWeekIdeas(run.week_start));
    // Woche voll: Runde erledigt, ohne Modellaufruf.
    if (remaining <= 0) return await finish(null);

    while (stage !== "fertig") {
      if (!canStart(stage, deadline, deps.nowMs())) {
        await save({ counts });
        return { status: "paused", stage };
      }

      if (stage === "sammeln") {
        const searchWeb = settings.sources.websearch && !noBudget && (settings.keywords.length > 0 || settings.profileText !== "");
        const [free, ws] = await Promise.all([
          collectFree(deps.sources, settings),
          searchWeb ? fetchWebsearch(deps.model, settings, { runId, deadline }) : Promise.resolve(null),
        ]);
        let signals = free.signals;
        const sourceErrors: string[] = Object.entries(free.errors).map(([k, v]) => `${k}: ${v}`);
        if (ws) {
          signals = normalizeSignals([...signals, ...ws.signals]);
          counts.websearch = ws.signals.length;
          if (ws.error) sourceErrors.push(`websearch: ${ws.error}`);
        }
        const saved = await store.saveSignals(runId, signals, iso(deps.nowMs()));
        await store.purgeSignals(iso(deps.nowMs() - SIGNAL_RETENTION_DAYS * 86_400_000));
        counts = { ...counts, ...free.counts, signals_new: saved.inserted, signals_seen: saved.updated };
        stage = "vorfiltern";
        await save({ stage, counts, note: sourceErrors.length ? sourceErrors.join("; ").slice(0, 200) : null });
        continue;
      }

      if (noBudget) return await finish("ohne_ki_kein_budget");

      if (stage === "vorfiltern") {
        const rows = await store.loadRunSignals(runId, false);
        if (!rows.length) return await finish("keine_signale");
        const keep = new Map<string, string>();
        for (let i = 0; i < rows.length; i += PREFILTER_CHUNK) {
          // Zu knapp für den nächsten Block: pausieren, der nächste Tick filtert neu (wenige Cent).
          if (deadline - deps.nowMs() < 50_000) {
            await save({ counts });
            return { status: "paused", stage };
          }
          const chunk = rows.slice(i, i + PREFILTER_CHUNK);
          const ps = promptSignals(chunk);
          const byRef = new Map(ps.map((p, j) => [p.ref, chunk[j]]));
          const p = buildPrefilterPrompt({ signals: ps, profile: settings.profileText, boundary: newDataBoundary() });
          const r = await callIdeaModel(deps.model, {
            kind: "vorfilter",
            model: IDEA_MODELS.haiku,
            runId,
            ideaId: null,
            system: p.system,
            user: p.user,
            format: PREFILTER_FORMAT,
            effort: "low",
            maxTokens: 4_000,
            timeoutMs: 45_000,
            estInputTokens: estimateTokens(p.system, p.user),
            deadline,
          });
          if (!r.ok) return r.kind === "budget" ? await finish(`budget_${r.reason}`) : await fail(`Vorfilter: ${r.error}`);
          const json = parseJsonText(r.text);
          const parsed = json.ok ? parsePrefilter(json.value, new Set(byRef.keys())) : json;
          if (!parsed.ok) return await fail(`Vorfilter: ${parsed.error}`);
          parsed.value.forEach((reason, ref) => {
            const row = byRef.get(ref);
            if (row) keep.set(row.id, reason);
          });
        }
        await store.setPrefilter(runId, keep);
        counts.kept = keep.size;
        stage = "verdichten";
        await save({ stage, counts });
        continue;
      }

      // verdichten
      const kept = await store.loadRunSignals(runId, true);
      if (!kept.length) return await finish("keine_signale");
      const ps = promptSignals(kept);
      const byRef = new Map(ps.map((p, j) => [p.ref, kept[j]]));
      const since = iso(deps.nowMs() - EXISTING_MONTHS * 30 * 86_400_000);
      const existingRows = await store.loadExistingIdeas(since, EXISTING_LIMIT);
      const existing: ExistingIdea[] = existingRows.map((e, i) => ({ ...e, ref: `e${i + 1}` }));
      const negatives = await store.loadNegatives(NEGATIVES_LIMIT);
      const p = buildSynthPrompt({
        signals: ps,
        existing: existing.map((e) => ({ ref: e.ref, title: e.title, status: e.status })),
        negatives: negatives.map((x) => ({ title: x.title, note: x.archive_note })),
        profile: settings.profileText,
        n: remaining,
        boundary: newDataBoundary(),
      });
      const r = await callIdeaModel(deps.model, {
        kind: "verdichten",
        model: IDEA_MODELS.sonnet,
        runId,
        ideaId: null,
        system: p.system,
        user: p.user,
        format: SYNTH_FORMAT,
        effort: "medium",
        maxTokens: 16_000,
        timeoutMs: 150_000,
        estInputTokens: estimateTokens(p.system, p.user),
        deadline,
      });
      if (!r.ok) return r.kind === "budget" ? await finish(`budget_${r.reason}`) : await fail(`Verdichten: ${r.error}`);
      const json = parseJsonText(r.text);
      const parsed = json.ok ? parseSynth(json.value, new Set(byRef.keys()), new Set(existing.map((e) => e.ref)), settings.ideasPerRun) : json;
      if (!parsed.ok) return await fail(`Verdichten: ${parsed.error}`);
      const merge = planMerge(parsed.value, existing, remaining);
      let revived = 0;
      for (const c of merge.create) {
        await store.createIdea(
          runId,
          {
            title: c.title,
            summary: c.summary,
            target_group: c.targetGroup,
            why_now: c.whyNow,
            segment: c.segment,
            region: c.region,
            ai_assessment: c.ai,
            title_key: titleKey(c.title),
          },
          evidenceOf(c, byRef),
        );
      }
      for (const v of merge.revive) if (await store.reviveIdea(v.id, runId, evidenceOf(v.idea, byRef), iso(deps.nowMs()))) revived++;
      for (const a of merge.attach) await store.attachEvidence(a.id, runId, evidenceOf(a.idea, byRef));
      counts = { ...counts, ideas_new: merge.create.length, ideas_revived: revived, ideas_attached: merge.attach.length };
      return await finish(merge.create.length + revived > 0 ? null : "keine_ideen");
    }
    return { status: "done", note: run.note };
  } catch (e) {
    // Kein Fremdtext im Fehler: nur Stufe und Fehlerart.
    console.error("Ideen-Lauf", runId, stage, e instanceof Error ? e.name : "unbekannt");
    return await fail(`Interner Fehler in Stufe ${stage}`).catch(() => ({ status: "error" as const, error: "Interner Fehler" }));
  } finally {
    await store.releaseRun(runId, leaseId).catch(() => undefined);
  }
}
