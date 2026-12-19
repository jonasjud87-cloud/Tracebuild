import { renderDraft, TEMPLATE_VERSION } from "../contract-template";
import { AutomationError } from "../errors";
import { schemaFor } from "../fields";
import type { AutomationDef, AutomationStore, Customer, FieldDef } from "../types";

const fields: FieldDef[] = [
  { key: "customerId", label: "Kunde", type: "customer", required: true, max: 36 },
  { key: "title", label: "Titel", type: "text", required: true, max: 140 },
  { key: "scope", label: "Leistung", type: "textarea", required: false, max: 8000 },
  { key: "start", label: "Beginn", type: "date", required: false, max: 10 },
];

async function loadCustomer(store: AutomationStore, id: string): Promise<Customer> {
  const customer = await store.customerById(id);
  if (!customer) throw new AutomationError("Kunde nicht gefunden.");
  return customer;
}

export const neuerVertrag: AutomationDef = {
  key: "neuer-vertrag",
  name: "Neuer Kundenvertrag",
  description: "Erstellt einen Vertragsentwurf mit Kundendaten und Platzhaltern. Nicht rechtlich geprüft, kein Versand.",
  stage: "aktiv",
  requiredEnv: [],
  fields,
  schema: schemaFor(fields),
  title: (input) => `Vertrag: ${input.title}`,
  async preview(input, store) {
    const customer = await loadCustomer(store, input.customerId);
    return {
      actions: [`Entwurf «${input.title}» für «${customer.name}» erstellen und im Hub speichern`],
      warnings: ["Der Entwurf enthält Platzhalter statt Klauseln und ist nicht rechtlich geprüft. Er wird nicht versendet."],
    };
  },
  steps: [
    {
      key: "entwurf",
      label: "Kunde laden und Entwurf erstellen",
      kind: "intern",
      async run({ runId, userId, input, store }) {
        const customer = await loadCustomer(store, input.customerId);
        const contractId = await store.insertContract({
          run_id: runId,
          customer_id: customer.id,
          title: input.title,
          body: renderDraft(customer, { title: input.title, scope: input.scope, start: input.start }),
          template_version: TEMPLATE_VERSION,
          created_by: userId,
        });
        return { contractId };
      },
    },
  ],
};
