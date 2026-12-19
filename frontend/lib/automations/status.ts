import type { AutomationCard, AutomationDef, AutomationStatus, Env } from "./types";

export function missingEnv(def: AutomationDef, env: Env): string[] {
  return def.requiredEnv.filter((name) => !env[name]?.trim());
}

/** Ohne Schritte bleibt eine Automation «nicht eingerichtet», auch wenn die Env gesetzt ist. */
export function statusOf(def: AutomationDef, env: Env): AutomationStatus {
  if (def.stage === "geplant") return "geplant";
  return def.steps.length === 0 || missingEnv(def, env).length > 0 ? "nicht_eingerichtet" : "bereit";
}

export function toCard(def: AutomationDef, env: Env, isAdmin: boolean): AutomationCard {
  const status = statusOf(def, env);
  const card: AutomationCard = { key: def.key, name: def.name, description: def.description, status, canRun: isAdmin && status === "bereit" };
  return isAdmin ? { ...card, fields: def.fields, missingEnv: missingEnv(def, env) } : card;
}
