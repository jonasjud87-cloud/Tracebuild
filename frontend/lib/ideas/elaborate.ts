/**
 * Ausarbeitung einer Idee zum Onepager: recherche (Sonnet 5.5, wenige Websuchen) → plan (Sonnet 5.5, JSON-Schema)
 * → fertig. Zwei Aufrufe bleiben: Zitate (web_search_result_location) werden zusammen mit output_config.format
 * abgelehnt, und ohne Zitate fehlen die bestätigten Konkurrenz-Links. Kein web_fetch: dessen Inhalt (z. B. PDF)
 * ist nicht begrenzbar, die Reserve wäre keine obere Schranke mehr. Höchstens zwei Fehlversuche.
 * Ohne Next.
 */
import type Anthropic from "@anthropic-ai/sdk";
import { newDataBoundary } from "@/lib/analysis-reference";
import { RESERVE_MESSAGES } from "./budget";
import { callIdeaModel, estimateTokens, type ModelDeps } from "./model";
import { extractSearchResults, parseJsonText, parsePlan } from "./parse";
import { IDEA_MODELS, SEARCH_INPUT_TOKENS } from "./pricing";
import { buildPlanPrompt, buildResearchPrompt, type PromptIdea } from "./prompts";
import { PLAN_FORMAT } from "./schemas";
import type { IdeaForPlan, IdeaStore, PlanPatch, ResearchPartial } from "./store-types";
import { canStart, LEASE_MS } from "./tick";

export type ElaborateDeps = { store: IdeaStore; model: ModelDeps; nowMs: () => number; newId: () => string };

export const MAX_PLAN_ATTEMPTS = 2;
export const RESEARCH_MAX_SEARCHES = 4;
export const RESEARCH_MAX_TOKENS = 8_000;
export const PLAN_MAX_TOKENS = 6_000;
/** Erster Recherche-Aufruf höchstens so lang; STAGE_MIN_MS.recherche lässt danach Platz für eine Fortsetzung. */
export const RESEARCH_TIMEOUT_MS = 120_000;
export const RESEARCH_MIN_CALL_MS = 60_000;
/** Wie oft eine an der Frist angehaltene Recherche über Anstösse hinweg fortgesetzt wird, bevor sie als Fehlversuch zählt. */
export const MAX_RESEARCH_PAUSES = 3;
/** Vorübergehende Fehler (Zeitüberschreitung, 429/529, 5xx, Netz): Der bezahlte Teil bleibt. Ablehnung und 400 verwerfen ihn. */
const KEEP_PARTIAL_ON: ReadonlySet<string> = new Set(["timeout", "overload", "transient"]);
/** Grösse des gespeicherten Teilergebnisses (JSON-Zeichen). Darüber zählt der Versuch als Fehler. */
const MAX_PARTIAL_CHARS = 1_500_000;

/**
 * Nur Websuche, direkt aufgerufen: ohne dynamische Filterung kommen die Treffer immer als web_search_tool_result
 * (nur diese und Zitate gelten als bestätigt), und eine Fortsetzung braucht keinen Code-Container.
 */
export function researchTools(): Anthropic.ToolUnion[] {
  return [{ type: "web_search_20260318", name: "web_search", max_uses: RESEARCH_MAX_SEARCHES, allowed_callers: ["direct"] }];
}

export type ElaborateResult =
  | { status: "busy" }
  | { status: "paused"; stage: "recherche" | "plan" }
  | { status: "done" }
  | { status: "budget"; message: string }
  | { status: "retry"; error: string }
  | { status: "failed"; error: string };

const iso = (ms: number) => new Date(ms).toISOString();

/** Gespeicherten Inhalt lesen; kaputt oder leer heisst: neu beginnen. */
function readPartial(p: ResearchPartial | null): { system: string; user: string; content: unknown[]; pauses: number } | null {
  if (!p) return null;
  try {
    const content = JSON.parse(p.contentJson) as unknown;
    return Array.isArray(content) && content.length ? { system: p.system, user: p.user, content, pauses: p.pauses } : null;
  } catch {
    return null;
  }
}

/**
 * Input-Schätzung der Recherche. Suchtreffer sind verschlüsselt, ihre Zeichenzahl sagt wenig über die Tokens:
 * je Trefferblock zählt deshalb mindestens SEARCH_INPUT_TOKENS, der übrige Inhalt nach Zeichen.
 */
export function researchInputTokens(system: string, user: string, resume: readonly unknown[]): number {
  const isHit = (b: unknown) => !!b && typeof b === "object" && (b as { type?: unknown }).type === "web_search_tool_result";
  const hits = resume.filter(isHit).length;
  const rest = resume.filter((b) => !isHit(b));
  return Math.max(estimateTokens(system, user, JSON.stringify(resume)), estimateTokens(system, user, JSON.stringify(rest)) + hits * SEARCH_INPUT_TOKENS);
}

const toPrompt = (i: IdeaForPlan): PromptIdea => ({
  title: i.title,
  summary: i.summary ?? "",
  targetGroup: i.target_group ?? "",
  whyNow: i.why_now ?? "",
  segment: i.segment,
  region: i.region,
});

export async function advanceElaboration(deps: ElaborateDeps, ideaId: string, deadline: number): Promise<ElaborateResult> {
  const { store } = deps;
  const leaseId = deps.newId();
  const now = deps.nowMs();
  const plan = await store.claimPlan(ideaId, leaseId, iso(now + LEASE_MS), iso(now));
  if (!plan) return { status: "busy" };
  const save = (patch: PlanPatch) => store.updatePlan(ideaId, leaseId, patch);

  const onFailure = async (error: string): Promise<ElaborateResult> => {
    const attempts = plan.attempts + 1;
    if (attempts >= MAX_PLAN_ATTEMPTS) {
      await save({ stage: "fehler", attempts, error: error.slice(0, 500) });
      await store.setIdeaStatus(ideaId, "ausarbeitung", "bereit_zur_ausarbeitung");
      return { status: "failed", error };
    }
    await save({ attempts, error: error.slice(0, 500) });
    return { status: "retry", error };
  };
  const onBudget = async (reason: keyof typeof RESERVE_MESSAGES): Promise<ElaborateResult> => {
    const message = reason === "monatsbudget" ? "Budget erschöpft" : RESERVE_MESSAGES[reason];
    await save({ error: message });
    await store.setIdeaStatus(ideaId, "ausarbeitung", "bereit_zur_ausarbeitung");
    return { status: "budget", message };
  };

  try {
    const loaded = await store.loadIdeaForPlan(ideaId);
    if (!loaded || loaded.idea.status !== "ausarbeitung") return { status: "busy" };
    const idea = toPrompt(loaded.idea);
    let stage = plan.stage;
    let researchText = plan.research_text ?? "";
    let researchUrls = plan.research_urls;

    if (stage === "recherche") {
      if (!canStart("recherche", deadline, deps.nowMs())) return { status: "paused", stage };
      const partial = readPartial(plan.research_partial);
      // Fortsetzung mit genau demselben Prompt (gleiche Datengrenze), sonst passt der Verlauf nicht zum Inhalt.
      const p = partial ?? buildResearchPrompt({ idea, evidence: loaded.evidence, boundary: newDataBoundary() });
      const resume = partial?.content;
      const r = await callIdeaModel(deps.model, {
        kind: "recherche",
        model: IDEA_MODELS.sonnet,
        runId: null,
        ideaId,
        system: p.system,
        user: p.user,
        tools: researchTools(),
        effort: "medium",
        maxTokens: RESEARCH_MAX_TOKENS,
        timeoutMs: RESEARCH_TIMEOUT_MS,
        minCallMs: RESEARCH_MIN_CALL_MS,
        estInputTokens: researchInputTokens(p.system, p.user, resume ?? []),
        maxSearches: RESEARCH_MAX_SEARCHES,
        resume,
        deadline,
      });
      if (!r.ok) {
        // Bezahlter Inhalt bleibt bei Frist, Budgetstopp und vorübergehenden Fehlern für den nächsten Anstoss erhalten.
        const paused = r.kind === "error" && r.resumable === true;
        const keep = r.content.length > 0 && (r.kind === "budget" || paused || KEEP_PARTIAL_ON.has(r.errorClass));
        const contentJson = keep ? JSON.stringify(r.content) : "";
        const pauses = (partial?.pauses ?? 0) + (paused ? 1 : 0);
        const usable = keep && contentJson.length <= MAX_PARTIAL_CHARS && pauses <= MAX_RESEARCH_PAUSES;
        await save(
          usable
            ? { research_partial: { system: p.system, user: p.user, contentJson, pauses }, research_urls: extractSearchResults(r.content).map((h) => h.url).slice(0, 200), error: null }
            : { research_partial: null, research_urls: [] },
        );
        if (r.kind === "budget") return await onBudget(r.reason);
        if (paused && usable) return { status: "paused", stage };
        return await onFailure(paused ? "Recherche: zu viele Unterbrechungen" : `Recherche: ${r.error}`);
      }
      researchText = r.text.slice(0, 60_000);
      researchUrls = extractSearchResults(r.content).map((h) => h.url).slice(0, 200);
      stage = "plan";
      await save({ stage, research_text: researchText, research_urls: researchUrls, research_partial: null, error: null });
    }

    if (stage === "plan") {
      if (!canStart("plan", deadline, deps.nowMs())) return { status: "paused", stage };
      const p = buildPlanPrompt({ idea, researchText, boundary: newDataBoundary() });
      const r = await callIdeaModel(deps.model, {
        kind: "plan",
        model: IDEA_MODELS.sonnet,
        runId: null,
        ideaId,
        system: p.system,
        user: p.user,
        format: PLAN_FORMAT,
        effort: "medium",
        maxTokens: PLAN_MAX_TOKENS,
        timeoutMs: 110_000,
        estInputTokens: estimateTokens(p.system, p.user),
        deadline,
      });
      if (!r.ok) return r.kind === "budget" ? await onBudget(r.reason) : await onFailure(`Plan: ${r.error}`);
      const json = parseJsonText(r.text);
      const parsed = json.ok ? parsePlan(json.value, researchUrls) : json;
      if (!parsed.ok) return await onFailure(`Plan: ${parsed.error}`);
      await save({ stage: "fertig", plan: parsed.value, error: null });
      await store.setIdeaStatus(ideaId, "ausarbeitung", "plan_fertig");
      return { status: "done" };
    }
    return { status: "done" };
  } catch (e) {
    console.error("Ausarbeitung", ideaId, e instanceof Error ? e.name : "unbekannt");
    return await onFailure("Interner Fehler").catch(() => ({ status: "failed" as const, error: "Interner Fehler" }));
  } finally {
    await store.releasePlan(ideaId, leaseId).catch(() => undefined);
  }
}
