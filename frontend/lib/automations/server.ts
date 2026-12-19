/** Gemeinsames der Automationen-Routen: Anmeldung, Admin-Prüfung, Abhängigkeiten und Fehlerantworten. */
import { z } from "zod";
import { logAudit } from "@/lib/auditLog";
import { done, fail, isAdminEmail, requirePortal, type PortalCtx } from "@/lib/comm/server";
import { isMissingSchema } from "@/lib/supabase/schema-errors";
import { AutomationError } from "./errors";
import { findAutomation } from "./registry";
import type { RunnerDeps } from "./runner";
import { supabaseAutomationStore } from "./store";
import type { RunRow } from "./types";

export { done, fail, isAdminEmail, requirePortal };

export async function requireAutomationAdmin(): Promise<Awaited<ReturnType<typeof requirePortal>>> {
  const auth = await requirePortal();
  if (auth.ok && !isAdminEmail(auth.ctx.email)) return { ok: false, res: fail("Nur Admins haben Zugriff auf Automationen.", 403) };
  return auth;
}

export function depsFor(ctx: PortalCtx): RunnerDeps {
  return {
    store: supabaseAutomationStore(ctx.admin),
    find: findAutomation,
    env: process.env,
    now: () => new Date(),
    uuid: () => crypto.randomUUID(),
  };
}

export function errorResponse(e: unknown) {
  if (e instanceof AutomationError) return fail(e.message, e.status);
  if (isMissingSchema(e instanceof Error ? e.message : undefined)) return fail("Automationen sind noch nicht eingerichtet (Migration fehlt).", 503);
  console.error("Automationen", e instanceof Error ? e.name : "unbekannt");
  return fail("Interner Fehler.", 500);
}

export function assertId(id: string): void {
  if (!z.uuid().safeParse(id).success) throw new AutomationError("Ungültige ID.");
}

export async function readBody<T>(request: Request, schema: z.ZodType<T>, message: string): Promise<T> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw new AutomationError("Ungültiger JSON-Body.");
  }
  const r = schema.safeParse(raw);
  if (!r.success) throw new AutomationError(message);
  return r.data;
}

/** Ohne Titel und Eingaben: Das Audit enthält keine Kundendaten. */
export function auditRun(ctx: PortalCtx, action: "automation_run" | "automation_resume", run: RunRow): Promise<void> {
  return logAudit(ctx.admin, { orgId: null, actorId: ctx.id, actorEmail: ctx.email, action, targetId: run.id, meta: { automation: run.automation_key, status: run.status } });
}
