import { test } from "node:test";
import assert from "node:assert/strict";
import { findPortalSection, GROUP_DEFS } from "./portal-nav";

test("Navigation: jeder Slug der Seitenleiste besteht, keiner doppelt", () => {
  const slugs = GROUP_DEFS.flatMap((g) => g.slugs).filter((s) => s !== "");
  for (const s of slugs) assert.ok(findPortalSection(s), s);
  assert.equal(new Set(slugs).size, slugs.length);
  assert.ok(slugs.includes("automationen"));
});

test("Navigation: bestehende Gruppen unverändert, Automationen neu bei Team", () => {
  assert.deepEqual(GROUP_DEFS, [
    { label: "Haupt", slugs: ["", "kommunikation", "aufgaben", "kalender"] },
    { label: "Geschäft", slugs: ["projekte", "produkte", "finanzen"] },
    { label: "Team", slugs: ["team", "agents", "automationen"] },
    { label: "Workspace", slugs: ["ressourcen", "dokumente", "entwicklung"] },
  ]);
});
