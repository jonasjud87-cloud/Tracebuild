import test from "node:test";
import assert from "node:assert/strict";
import { bodyLabel, dmKey, isReactionEmoji, parseGif, pollClosed, safeFileName, toggleEmoji, validateBody, validateFile, validatePoll } from "./util";

test("dmKey ist unabhängig von der Reihenfolge", () => {
  assert.equal(dmKey("a", "b"), dmKey("b", "a"));
  assert.notEqual(dmKey("a", "b"), dmKey("a", "c"));
});

test("validateBody", () => {
  assert.equal(validateBody("  hi ", true).ok, true);
  assert.equal(validateBody("   ", true).ok, false);
  assert.equal(validateBody(undefined, false).ok, true);
  assert.equal(validateBody(5, true).ok, false);
  assert.equal(validateBody("x".repeat(4001), true).ok, false);
});

test("validatePoll", () => {
  assert.equal(validatePoll({ question: "Pizza?", options: ["Ja", "Nein"] }).ok, true);
  assert.equal(validatePoll({ question: "Pizza?", options: ["Ja", "Ja"] }).ok, false);
  assert.equal(validatePoll({ question: "", options: ["a", "b"] }).ok, false);
  assert.equal(validatePoll({ question: "q", options: Array.from({ length: 11 }, (_, i) => `o${i}`) }).ok, false);
  assert.equal(validatePoll({ question: "q", options: ["a", "b"], closesAt: "2000-01-01T00:00:00Z" }).ok, false);
});

test("validateFile und safeFileName", () => {
  assert.equal(validateFile("a.pdf", 100).ok, true);
  assert.equal(validateFile("a.pdf", 26 * 1024 * 1024).ok, false);
  assert.equal(validateFile("", 5).ok, false);
  assert.equal(safeFileName("../Bericht Ä final.pdf").includes("/"), false);
  assert.equal(safeFileName("???"), "datei");
});

test("toggleEmoji und pollClosed", () => {
  assert.deepEqual(toggleEmoji(["a"], "b"), ["a", "b"]);
  assert.deepEqual(toggleEmoji(["a", "b"], "b"), ["a"]);
  assert.equal(pollClosed({ closed: false, closesAt: null }), false);
  assert.equal(pollClosed({ closed: true, closesAt: null }), true);
  assert.equal(pollClosed({ closed: false, closesAt: "2000-01-01T00:00:00Z" }), true);
});

test("parseGif akzeptiert nur Giphy-Medien", () => {
  assert.equal(parseGif("gif:https://media2.giphy.com/media/abc/200.gif"), "https://media2.giphy.com/media/abc/200.gif");
  assert.equal(parseGif("gif:https://evil.example/x.gif"), null);
  assert.equal(parseGif("gif:http://media.giphy.com/x.gif"), null);
  assert.equal(parseGif("hallo"), null);
  assert.equal(bodyLabel("gif:https://media.giphy.com/media/a/b.gif"), "GIF");
  assert.equal(validateBody("gif:javascript:alert(1)", true).ok, false);
});

test("isReactionEmoji", () => {
  for (const e of ["👍", "❤️", "🇨🇭", "👨‍👩‍👧", "👍🏽", "1️⃣", "🏗️"]) assert.equal(isReactionEmoji(e), true, e);
  for (const e of ["a", "hi", "", "<b>", "👍👍👍👍👍👍👍👍👍", 5]) assert.equal(isReactionEmoji(e), false, String(e));
});
