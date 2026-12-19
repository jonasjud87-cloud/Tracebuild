/** Das Schema entsteht aus den Felddefinitionen, damit Formular und Prüfung nicht auseinanderlaufen. */
import { z } from "zod";
import { AutomationError } from "./errors";
import type { AutomationDef, AutomationInput, FieldDef } from "./types";

/** Steuerzeichen, Unicode-Zeilentrenner und Zeichen, die die Schreibrichtung umkehren. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f\u200e\u200f\u2028\u2029\u202a-\u202e\u2066-\u2069]/;

function formatError(f: FieldDef, v: string): string | null {
  // Einzeilige Felder ohne Umbruch: sonst liessen sich im Vertragstext Zeilen vortäuschen.
  if (f.type === "textarea" ? v.includes("\u0000") : CONTROL_CHARS.test(v)) return "enthält ungültige Zeichen";
  if (f.type === "email" && !z.email().safeParse(v).success) return "ist keine gültige E-Mail-Adresse";
  if (f.type === "date" && !z.iso.date().safeParse(v).success) return "ist kein gültiges Datum";
  if (f.type === "customer" && !z.uuid().safeParse(v).success) return "ist ungültig";
  if (f.type === "select" && !f.options?.some((o) => o.value === v)) return "ist ungültig";
  return null;
}

function fieldSchema(f: FieldDef): z.ZodType<string> {
  const base = z
    .string({ error: `${f.label} ist ungültig.` })
    .trim()
    .max(f.max, `${f.label} ist zu lang (höchstens ${f.max} Zeichen).`)
    .superRefine((v, ctx) => {
      const problem = v === "" ? (f.required ? "fehlt" : null) : formatError(f, v);
      if (problem) ctx.addIssue({ code: "custom", message: `${f.label} ${problem}.` });
    });
  // prefault statt default: Der Ersatzwert durchläuft die Prüfung, ein fehlendes Pflichtfeld fällt also auf.
  return base.prefault("");
}

export function schemaFor(fields: readonly FieldDef[]): z.ZodType<AutomationInput> {
  return z.strictObject(Object.fromEntries(fields.map((f) => [f.key, fieldSchema(f)])));
}

export function parseInput(def: AutomationDef, raw: unknown): AutomationInput {
  const r = def.schema.safeParse(raw);
  if (r.success) return r.data;
  const issue = r.error.issues[0];
  if (issue?.code === "unrecognized_keys") throw new AutomationError("Unbekanntes Feld in den Eingaben.");
  throw new AutomationError(issue?.path.length ? issue.message : "Ungültige Eingaben.");
}
