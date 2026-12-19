import { schemaFor } from "../fields";
import type { AutomationDef, FieldDef } from "../types";

const fields: FieldDef[] = [
  { key: "name", label: "Firma", type: "text", required: true, max: 120 },
  { key: "contactName", label: "Kontaktperson", type: "text", required: false, max: 120 },
  { key: "email", label: "E-Mail", type: "email", required: false, max: 200 },
  { key: "phone", label: "Telefon", type: "text", required: false, max: 40 },
  { key: "address", label: "Adresse", type: "text", required: false, max: 300 },
  { key: "notes", label: "Notiz", type: "textarea", required: false, max: 2000 },
];

const norm = (name: string) => name.trim().replace(/\s+/g, " ").toLocaleLowerCase("de-CH");

export const neuerKunde: AutomationDef = {
  key: "neuer-kunde",
  name: "Neuer Kunde",
  description: "Legt einen Kunden mit Kontaktdaten im Hub an. Ein Architect-Mandant entsteht dabei nicht.",
  stage: "aktiv",
  requiredEnv: [],
  fields,
  schema: schemaFor(fields),
  title: (input) => `Kunde: ${input.name}`,
  async preview(input, store) {
    const same = (await store.listCustomers()).some((c) => norm(c.name) === norm(input.name));
    return {
      actions: [`Kunde «${input.name}» im Hub anlegen`],
      warnings: same ? [`Ein Kunde mit dem Namen «${input.name}» besteht bereits. Beim Ausführen entsteht ein zweiter Eintrag.`] : [],
    };
  },
  steps: [
    {
      key: "kunde",
      label: "CRM-Kunde anlegen",
      kind: "intern",
      async run({ runId, userId, input, store }) {
        const customerId = await store.insertCustomer({
          run_id: runId,
          name: input.name,
          contact_name: input.contactName || null,
          email: input.email || null,
          phone: input.phone || null,
          address: input.address || null,
          notes: input.notes || null,
          created_by: userId,
        });
        return { customerId };
      },
    },
  ],
};
