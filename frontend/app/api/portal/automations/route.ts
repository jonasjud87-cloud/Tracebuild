import { AUTOMATIONS } from "@/lib/automations/registry";
import { done, isAdminEmail, requirePortal } from "@/lib/automations/server";
import { toCard } from "@/lib/automations/status";
import type { AutomationsOverview } from "@/lib/automations/types";

export const dynamic = "force-dynamic";

/** Karten für alle im Hub. Felder und fehlende Einstellungen nur für Admins. */
export async function GET() {
  const auth = await requirePortal();
  if (!auth.ok) return auth.res;
  const isAdmin = isAdminEmail(auth.ctx.email);
  return done<AutomationsOverview>({ automations: AUTOMATIONS.map((def) => toCard(def, process.env, isAdmin)), isAdmin });
}
