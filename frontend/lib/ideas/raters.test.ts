import { test } from "node:test";
import assert from "node:assert/strict";
import { authorizeIdeaAction, canRate, raterFor, REQUIRED_KEYS } from "./raters";

test("raterFor: alle Konten von Livio ergeben livio", () => {
  for (const e of ["livio.thoma07@gmail.com", "liviocyrill.thomamanser@gmail.com", "livio.thoma@tracebuild.ch"]) {
    assert.equal(raterFor(e)?.key, "livio", e);
  }
  assert.equal(raterFor("jonasjud87@gmail.com")?.key, "jonas");
  assert.equal(raterFor("jonas.jud@tracebuild.ch")?.key, "jonas");
});

test("raterFor: Gross- und Kleinschreibung, Leerzeichen", () => {
  assert.equal(raterFor("  JonasJud87@Gmail.com ")?.key, "jonas");
});

test("raterFor: Firmenkonten und Leeres ohne Stimme", () => {
  assert.equal(raterFor("info@tracebuild.ch"), null);
  assert.equal(raterFor("tracebuild.info@gmail.com"), null);
  assert.equal(raterFor(""), null);
  assert.equal(raterFor(null), null);
  assert.equal(raterFor("fremd@example.com"), null);
  assert.equal(canRate("info@tracebuild.ch"), false);
});

test("REQUIRED_KEYS: beide Personen", () => {
  assert.deepEqual([...REQUIRED_KEYS], ["jonas", "livio"]);
});

test("authorizeIdeaAction: info@ liest, bewertet und ändert nicht", () => {
  assert.equal(authorizeIdeaAction("info@tracebuild.ch", "read"), true);
  assert.equal(authorizeIdeaAction("info@tracebuild.ch", "rate"), false);
  assert.equal(authorizeIdeaAction("info@tracebuild.ch", "admin"), false);
});

test("authorizeIdeaAction: Admin ohne Person ändert, bewertet nicht", () => {
  assert.equal(authorizeIdeaAction("tracebuild.info@gmail.com", "admin"), true);
  assert.equal(authorizeIdeaAction("tracebuild.info@gmail.com", "rate"), false);
});

test("authorizeIdeaAction: Bewerter ohne Admin-Konto bewertet, ändert nicht", () => {
  assert.equal(authorizeIdeaAction("jonas.jud@tracebuild.ch", "rate"), true);
  assert.equal(authorizeIdeaAction("jonas.jud@tracebuild.ch", "admin"), false);
  assert.equal(authorizeIdeaAction("jonasjud87@gmail.com", "admin"), true);
});
