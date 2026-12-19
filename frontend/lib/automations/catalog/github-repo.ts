import { schemaFor } from "../fields";
import type { AutomationDef, FieldDef } from "../types";

const fields: FieldDef[] = [
  { key: "name", label: "Name", type: "text", required: true, max: 100 },
  { key: "description", label: "Beschreibung", type: "text", required: false, max: 300 },
  {
    key: "visibility",
    label: "Sichtbarkeit",
    type: "select",
    required: true,
    max: 10,
    options: [
      { value: "private", label: "Privat" },
      { value: "public", label: "Öffentlich" },
    ],
  },
];

/** Ohne Schritte immer «nicht eingerichtet». Offene Punkte: docs/automationen-offene-punkte.md. */
export const githubRepo: AutomationDef = {
  key: "github-repo",
  name: "Neues GitHub-Repo",
  description: "Legt ein Repository für ein neues Vorhaben an, standardmässig privat.",
  stage: "aktiv",
  requiredEnv: ["AUTOMATION_GITHUB_TOKEN", "AUTOMATION_GITHUB_OWNER"],
  fields,
  schema: schemaFor(fields),
  title: (input) => `Repo: ${input.name}`,
  preview: async () => ({ actions: [], warnings: [] }),
  steps: [],
};
