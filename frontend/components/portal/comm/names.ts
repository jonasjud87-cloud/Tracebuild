import type { CommConversation, CommMember } from "@/lib/comm/types";

export function peerOf(conv: CommConversation, meId: string, teamMap: Map<string, CommMember>): CommMember | undefined {
  if (conv.kind !== "dm") return undefined;
  const other = conv.participants.find((p) => p.id !== meId);
  return other ? teamMap.get(other.id) : undefined;
}

export function conversationTitle(conv: CommConversation, meId: string, teamMap: Map<string, CommMember>): string {
  if (conv.kind === "group") return conv.title ?? "Gruppe";
  return peerOf(conv, meId, teamMap)?.name ?? "Chat";
}
