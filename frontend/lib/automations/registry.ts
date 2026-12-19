/** Katalog: eine Automation = eine Datei in catalog/ plus ein Eintrag hier. */
import { architectMandant, kundenOnboarding } from "./catalog/geplant";
import { githubRepo } from "./catalog/github-repo";
import { neuerKunde } from "./catalog/neuer-kunde";
import { neuerVertrag } from "./catalog/neuer-vertrag";
import type { AutomationDef } from "./types";

export const AUTOMATIONS: readonly AutomationDef[] = [neuerKunde, neuerVertrag, githubRepo, architectMandant, kundenOnboarding];

export function findAutomation(key: string): AutomationDef | undefined {
  return AUTOMATIONS.find((a) => a.key === key);
}
