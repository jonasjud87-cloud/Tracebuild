/**
 * Führt Automationen aus: ein Lauf je Idempotenz-Schlüssel, Schritte der Reihe nach, Lease gegen
 * gleichzeitige Ausführung. Erledigte Schritte laufen bei einer Wiederaufnahme nicht erneut.
 */
import { createHash } from "node:crypto";
import { AutomationError, clip, safeMessage } from "./errors";
import { parseInput } from "./fields";
import { statusOf } from "./status";
import type { AutomationDef, AutomationInput, AutomationStore, Env, PreviewView, RunRow, RunView, StepState } from "./types";

/** Länger als maxDuration der Routen (60 s): Ein abgelaufener Lease gehört einem toten Prozess. */
export const LEASE_MS = 120_000;
const MAX_TITLE = 160;
const MAX_NAME = 80;

export type RunnerDeps = {
  store: AutomationStore;
  find: (key: string) => AutomationDef | undefined;
  env: Env;
  now: () => Date;
  uuid: () => string;
};
export type Actor = { id: string; name: string };

function runnable(deps: RunnerDeps, key: string): AutomationDef {
  const def = deps.find(key);
  if (!def) throw new AutomationError("Automation nicht gefunden.", 404);
  const status = statusOf(def, deps.env);
  if (status === "geplant") throw new AutomationError("Diese Automation ist erst geplant.", 409);
  if (status === "nicht_eingerichtet") throw new AutomationError("Diese Automation ist nicht eingerichtet.", 409);
  if (def.steps.some((s) => s.kind === "ki")) throw new AutomationError("KI-Schritte sind nicht freigegeben.", 409);
  return def;
}

const titleOf = (def: AutomationDef, input: AutomationInput) => clip(def.title(input), MAX_TITLE);
/** Die Eingaben werden nach Erfolg geleert, der Hash bleibt zum Vergleich. Der Schlüssel dient als Salz. */
const hashInput = (key: string, input: AutomationInput) =>
  createHash("sha256").update(JSON.stringify([key, Object.entries(input).sort(([a], [b]) => (a < b ? -1 : 1))])).digest("hex");
const leaseUntil = (now: Date) => new Date(now.getTime() + LEASE_MS).toISOString();

export async function previewRun(deps: RunnerDeps, key: string, rawInput: unknown): Promise<PreviewView> {
  const def = runnable(deps, key);
  const input = parseInput(def, rawInput);
  return { title: titleOf(def, input), ...(await def.preview(input, deps.store)) };
}

async function execute(deps: RunnerDeps, def: AutomationDef, run: RunRow, input: AutomationInput, leaseId: string, actor: Actor): Promise<RunRow> {
  const { store } = deps;
  const current = async () => (await store.runById(run.id)) ?? run;
  let steps: StepState[] = def.steps.map((s) => run.steps.find((x) => x.key === s.key) ?? { key: s.key, status: "offen", finishedAt: null, error: null, output: {} });
  const withStep = (key: string, patch: Partial<StepState>) => steps.map((s) => (s.key === key ? { ...s, ...patch } : s));

  for (const step of def.steps) {
    if (steps.find((s) => s.key === step.key)?.status === "fertig") continue;
    try {
      const output = await step.run({ runId: run.id, userId: actor.id, input, store });
      steps = withStep(step.key, { status: "fertig", finishedAt: deps.now().toISOString(), error: null, output });
    } catch (e) {
      if (!(e instanceof AutomationError)) console.error("Automation", def.key, step.key, e instanceof Error ? e.name : "unbekannt");
      const error = safeMessage(e, def.requiredEnv, deps.env);
      const finishedAt = deps.now().toISOString();
      steps = withStep(step.key, { status: "fehler", finishedAt, error });
      await store.saveRun(run.id, leaseId, { status: "fehler", steps, error, finished_at: finishedAt, lease_id: null, lease_until: null });
      return current();
    }
    // Lease verloren: Jemand anderes führt den Lauf weiter, hier nichts mehr tun.
    if (!(await store.saveRun(run.id, leaseId, { steps }))) return current();
  }
  // Eingaben braucht nur die Wiederaufnahme, danach weg damit.
  await store.saveRun(run.id, leaseId, { status: "fertig", steps, error: null, input: {}, finished_at: deps.now().toISOString(), lease_id: null, lease_until: null });
  return current();
}

export type StartArgs = { key: string; input: unknown; idempotencyKey: string; actor: Actor };

export async function startRun(deps: RunnerDeps, args: StartArgs): Promise<{ run: RunRow; created: boolean }> {
  const { store } = deps;
  const { actor } = args;
  const def = runnable(deps, args.key);
  const input = parseInput(def, args.input);

  const inputHash = hashInput(args.idempotencyKey, input);

  const replay = async () => {
    const run = await store.runByKey(args.idempotencyKey);
    if (!run) return null;
    if (run.automation_key !== def.key || run.started_by !== actor.id || run.input_hash !== inputHash) throw new AutomationError("Dieser Ausführungsschlüssel ist bereits vergeben.", 409);
    return { run, created: false };
  };
  const known = await replay();
  if (known) return known;

  // Dieselbe Prüfung wie in der Vorschau: unbekannte Verweise ergeben keinen Lauf.
  await def.preview(input, store);

  const leaseId = deps.uuid();
  const run = await store.insertRun({
    automation_key: def.key,
    title: titleOf(def, input),
    idempotency_key: args.idempotencyKey,
    input,
    input_hash: inputHash,
    steps: def.steps.map((s) => ({ key: s.key, status: "offen", finishedAt: null, error: null, output: {} })),
    lease_id: leaseId,
    lease_until: leaseUntil(deps.now()),
    started_by: actor.id,
    started_by_name: clip(actor.name, MAX_NAME),
  });
  if (!run) {
    const other = await replay();
    if (other) return other;
    throw new AutomationError("Der Lauf konnte nicht angelegt werden.", 409);
  }
  return { run: await execute(deps, def, run, input, leaseId, actor), created: true };
}

export async function resumeRun(deps: RunnerDeps, id: string, actor: Actor): Promise<RunRow> {
  const { store } = deps;
  const found = await store.runById(id);
  if (!found) throw new AutomationError("Lauf nicht gefunden.", 404);
  if (found.status === "fertig") throw new AutomationError("Der Lauf ist bereits fertig.", 409);
  const def = runnable(deps, found.automation_key);
  const input = parseInput(def, found.input);
  const now = deps.now();
  const leaseId = deps.uuid();
  const run = await store.claimRun(id, leaseId, leaseUntil(now), now.toISOString());
  if (!run) throw new AutomationError("Der Lauf ist noch aktiv oder bereits fertig.", 409);
  return execute(deps, def, run, input, leaseId, actor);
}

/** Ohne Eingaben und Lease. */
export function toRunView(run: RunRow, find: RunnerDeps["find"], now: Date): RunView {
  const def = find(run.automation_key);
  const expired = run.status === "laeuft" && run.lease_until !== null && Date.parse(run.lease_until) < now.getTime();
  return {
    id: run.id,
    automationName: def?.name ?? run.automation_key,
    title: run.title,
    status: run.status,
    error: run.error,
    steps: run.steps.map((s) => ({ ...s, label: def?.steps.find((x) => x.key === s.key)?.label ?? s.key })),
    startedByName: run.started_by_name,
    createdAt: run.created_at,
    finishedAt: run.finished_at,
    canResume: def !== undefined && (run.status === "fehler" || expired),
  };
}
