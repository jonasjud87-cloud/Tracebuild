/**
 * Neue Ideen gegen bestehende abgleichen. Rein.
 * Backlog-Treffer werden wiederbelebt (neue Runde, zählt zu den n). Alle anderen Treffer erhalten nur
 * Belege. Archivierte Ideen werden nie wiederbelebt.
 */
import { findDuplicate } from "./normalize";
import type { ParsedIdea } from "./parse";
import type { IdeaStatus } from "./types";

export type ExistingIdea = { id: string; ref: string; title: string; status: IdeaStatus };
export type MergePlan = {
  create: ParsedIdea[];
  revive: { id: string; idea: ParsedIdea }[];
  attach: { id: string; idea: ParsedIdea }[];
};

export function planMerge(parsed: readonly ParsedIdea[], existing: readonly ExistingIdea[], n: number): MergePlan {
  const byRef = new Map(existing.map((e) => [e.ref, e]));
  const out: MergePlan = { create: [], revive: [], attach: [] };
  const touched = new Set<string>();
  const counted = () => out.create.length + out.revive.length;

  for (const p of parsed) {
    const dup = (p.existingRef ? byRef.get(p.existingRef) : undefined) ?? findDuplicate(p.title, existing);
    if (dup) {
      if (dup.status === "backlog" && !touched.has(dup.id) && counted() < n) {
        out.revive.push({ id: dup.id, idea: p });
      } else {
        out.attach.push({ id: dup.id, idea: p });
      }
      touched.add(dup.id);
      continue;
    }
    const twin = findDuplicate(p.title, out.create);
    if (twin) {
      twin.signalIds = Array.from(new Set(twin.signalIds.concat(p.signalIds)));
      continue;
    }
    if (counted() < n) out.create.push({ ...p, signalIds: [...p.signalIds] });
  }
  return out;
}
