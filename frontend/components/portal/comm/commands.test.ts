import test from "node:test";
import assert from "node:assert/strict";
import { availableCommands, findCommand, parseAvailability, parseCommand, parsePollArgs, resolveMember } from "./commands";
import type { CommConversation, CommMember } from "@/lib/comm/types";

const member = (id: string, name: string): CommMember => ({ id, name, email: `${name.toLowerCase().replace(/\s/g, ".")}@x.ch`, color: "#fff", initials: "XX", position: "Teammitglied", bio: "", availability: "available", isAdmin: false, lastSeenAt: null });
const team = [member("1", "Livio Thoma"), member("2", "Jonas Jud"), member("3", "Jonas Meier")];

test("parseCommand", () => {
  assert.deepEqual(parseCommand("/poll Frage | a | b"), { name: "poll", rest: "Frage | a | b" });
  assert.deepEqual(parseCommand("/HELP"), { name: "help", rest: "" });
  assert.equal(parseCommand("hallo"), null);
  assert.equal(parseCommand("//escaped"), null);
});

test("findCommand inklusive Alias", () => {
  assert.equal(findCommand("hilfe")?.name, "help");
  assert.equal(findCommand("gibtsnicht"), undefined);
});

test("parsePollArgs", () => {
  const ok = parsePollArgs("Mittag? | Pizza | Sushi");
  assert.equal(ok.ok, true);
  if (ok.ok) assert.deepEqual(ok.poll.options, ["Pizza", "Sushi"]);
  assert.equal(parsePollArgs("Nur Frage").ok, false);
  assert.equal(parsePollArgs("Frage | A | A").ok, false);
});

test("resolveMember", () => {
  assert.equal(resolveMember("livio", team, "9").ok, true);
  assert.equal(resolveMember("jonas", team, "9").ok, false);
  const exact = resolveMember("Jonas Jud", team, "9");
  assert.equal(exact.ok && exact.member.id, "2");
  assert.equal(resolveMember("livio", team, "1").ok, false);
  assert.equal(resolveMember("", team, "9").ok, false);
});

test("parseAvailability", () => {
  assert.equal(parseAvailability("Beschäftigt"), "busy");
  assert.equal(parseAvailability("abwesend"), "away");
  assert.equal(parseAvailability("online"), "available");
  assert.equal(parseAvailability("xyz"), null);
});

test("availableCommands blendet Gruppenbefehle in DMs aus", () => {
  const dm = { kind: "dm", myRole: "member" } as CommConversation;
  const group = { kind: "group", myRole: "admin" } as CommConversation;
  const member = { kind: "group", myRole: "member" } as CommConversation;
  assert.equal(availableCommands(dm).some((c) => c.name === "rename"), false);
  assert.equal(availableCommands(group).some((c) => c.name === "rename"), true);
  assert.equal(availableCommands(member).some((c) => c.name === "rename"), false);
  assert.equal(availableCommands(member).some((c) => c.name === "leave"), true);
});
