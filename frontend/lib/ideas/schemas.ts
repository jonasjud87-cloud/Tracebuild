/**
 * JSON-Schemas für output_config.format und parallele zod-Schemas zum Parsen. Rein.
 * Grenzen (1-10, Längen) setzt erst zod bzw. parse.ts durch: structured outputs erzwingen sie unter
 * Umständen nicht (Annahme).
 */
import { z } from "zod";

type JsonSchema = { [key: string]: unknown };
export type JsonFormat = { type: "json_schema"; schema: JsonSchema };

const str = { type: "string" };
const int = { type: "integer" };
const obj = (properties: Record<string, unknown>): JsonSchema => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
const arr = (items: unknown) => ({ type: "array", items });

export const PREFILTER_FORMAT: JsonFormat = {
  type: "json_schema",
  schema: obj({ keep: arr(obj({ id: str, reason: str })) }),
};

export const SYNTH_FORMAT: JsonFormat = {
  type: "json_schema",
  schema: obj({
    ideas: arr(
      obj({
        title: str,
        summary: str,
        target_group: str,
        segment: { type: "string", enum: ["b2b", "b2c", "beide"] },
        region: { type: "string", enum: ["ch", "dach", "international"] },
        why_now: str,
        signal_ids: arr(str),
        existing_ref: { type: ["string", "null"] },
        ai: obj({ problem: int, markt: int, machbarkeit: int, begruendung: str }),
      }),
    ),
  }),
};

/** Onepager. Konkurrenz-URLs prüft parse.ts gegen die bestätigten Suchtreffer. */
export const PLAN_FORMAT: JsonFormat = {
  type: "json_schema",
  schema: obj({
    problem: str,
    zielgruppe: str,
    loesung: str,
    features: arr(str),
    konkurrenz: arr(obj({ name: str, url: { type: ["string", "null"] }, beschreibung: str })),
    monetarisierung: str,
    groesstes_risiko: str,
    naechster_schritt: str,
  }),
};

// ── zod: tolerant beim Lesen, streng beim Ergebnis ─────────────────────────────

export const PrefilterZ = z.object({ keep: z.array(z.object({ id: z.string(), reason: z.string() })) });

export const SynthIdeaZ = z.object({
  title: z.string(),
  summary: z.string(),
  target_group: z.string(),
  segment: z.enum(["b2b", "b2c", "beide"]).nullable().catch(null),
  region: z.enum(["ch", "dach", "international"]).nullable().catch(null),
  why_now: z.string(),
  signal_ids: z.array(z.string()),
  existing_ref: z.string().nullable().optional(),
  ai: z.object({ problem: z.number(), markt: z.number(), machbarkeit: z.number(), begruendung: z.string() }),
});
export const SynthZ = z.object({ ideas: z.array(z.unknown()) });

export const PlanZ = z.object({
  problem: z.string(),
  zielgruppe: z.string(),
  loesung: z.string(),
  features: z.array(z.string()),
  konkurrenz: z.array(z.object({ name: z.string(), url: z.string().nullable(), beschreibung: z.string() })),
  monetarisierung: z.string(),
  groesstes_risiko: z.string(),
  naechster_schritt: z.string(),
});
