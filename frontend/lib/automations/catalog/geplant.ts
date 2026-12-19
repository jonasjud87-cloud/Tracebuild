import { schemaFor } from "../fields";
import type { AutomationDef } from "../types";

const planned = (key: string, name: string, description: string): AutomationDef => ({
  key,
  name,
  description,
  stage: "geplant",
  requiredEnv: [],
  fields: [],
  schema: schemaFor([]),
  title: () => name,
  preview: async () => ({ actions: [], warnings: [] }),
  steps: [],
});

export const architectMandant = planned("architect-mandant", "Architect-Mandant anlegen", "Erstellt den Mandanten in Tracebuild Architect und verknüpft ihn mit dem Kunden.");
export const kundenOnboarding = planned("kunden-onboarding", "Kunden-Onboarding", "Kunde, Vertragsentwurf und Repository in einem Durchgang.");
