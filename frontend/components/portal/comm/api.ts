import { fetchJson } from "@/lib/fetch-json";
import { createClient } from "@/lib/supabase/client";
import type { CommAttachmentInput, CommMember, CommBootstrap, CommConversation, CommMessage, CommSearchHit, CommSendInput } from "@/lib/comm/types";

const BASE = "/api/portal/comm";

export type Res<T> = { ok: true; data: T } | { ok: false; error: string };

async function call<T>(url: string, method: string, body?: unknown, fallback = "Aktion fehlgeschlagen."): Promise<Res<T>> {
  const res = await fetchJson<T>(`${BASE}${url}`, {
    init: { method, headers: body !== undefined ? { "Content-Type": "application/json" } : undefined, body: body !== undefined ? JSON.stringify(body) : undefined },
    fallbackError: fallback,
  });
  return res.ok ? { ok: true, data: res.data } : { ok: false, error: res.error };
}

export const commApi = {
  bootstrap: () => call<CommBootstrap>("/bootstrap", "GET", undefined, "Kommunikation konnte nicht geladen werden."),
  conversations: () => call<CommConversation[]>("/conversations", "GET"),
  createDm: (userId: string) => call<CommConversation>("/conversations", "POST", { kind: "dm", userId }),
  createGroup: (input: { title: string; description?: string; memberIds: string[] }) => call<CommConversation>("/conversations", "POST", { kind: "group", ...input }),
  patchConversation: (id: string, body: Record<string, unknown>) => call<CommConversation | { ok: true }>(`/conversations/${id}`, "PATCH", body),
  messages: (id: string, before?: string) =>
    call<{ messages: CommMessage[]; hasMore: boolean }>(`/conversations/${id}/messages${before ? `?before=${encodeURIComponent(before)}` : ""}`, "GET", undefined, "Nachrichten konnten nicht geladen werden."),
  message: (id: string) => call<CommMessage>(`/messages/${id}`, "GET"),
  send: (id: string, input: CommSendInput) => call<CommMessage>(`/conversations/${id}/messages`, "POST", input, "Nachricht konnte nicht gesendet werden."),
  edit: (id: string, body: string) => call<CommMessage>(`/messages/${id}`, "PATCH", { body }),
  remove: (id: string) => call<CommMessage>(`/messages/${id}`, "DELETE"),
  react: (id: string, emoji: string) => call<{ active: boolean }>(`/messages/${id}/reactions`, "POST", { emoji }),
  vote: (pollId: string, optionIds: string[]) => call<{ ok: true }>(`/polls/${pollId}/vote`, "POST", { optionIds }),
  closePoll: (pollId: string) => call<{ ok: true }>(`/polls/${pollId}/close`, "POST", {}),
  search: (q: string) => call<CommSearchHit[]>(`/search?q=${encodeURIComponent(q)}`, "GET", undefined, "Suche fehlgeschlagen."),
  profile: (body: { userId?: string; position?: string; bio?: string; availability?: string }) => call<CommMember | null>("/profile", "PATCH", body, "Profil konnte nicht gespeichert werden."),
  pin: (id: string, value: boolean) => call<{ pinned: boolean }>(`/messages/${id}/pin`, "POST", { value }),
  star: (id: string, value: boolean) => call<{ starred: boolean }>(`/messages/${id}/star`, "POST", { value }),
  starred: () => call<CommMessage[]>("/starred", "GET", undefined, "Gespeicherte Nachrichten konnten nicht geladen werden."),
  pins: (id: string) => call<CommMessage[]>(`/conversations/${id}/pins`, "GET"),
  unread: () => call<{ total: number }>("/unread", "GET"),
};

export async function uploadAttachment(conversationId: string, file: File): Promise<Res<CommAttachmentInput>> {
  const prep = await call<{ path: string; token: string; name: string; size: number }>("/upload", "POST", { conversationId, name: file.name, size: file.size }, "Upload konnte nicht vorbereitet werden.");
  if (!prep.ok) return prep;
  const { error } = await createClient().storage.from("comm-files").uploadToSignedUrl(prep.data.path, prep.data.token, file, { contentType: file.type || "application/octet-stream" });
  if (error) return { ok: false, error: `«${file.name}» konnte nicht hochgeladen werden.` };
  return { ok: true, data: { path: prep.data.path, name: prep.data.name, mime: file.type || "application/octet-stream", size: file.size } };
}
