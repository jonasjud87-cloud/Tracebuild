"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { previewOf } from "@/lib/comm/util";
import type { CommAttachmentInput, CommConversation, CommMember, CommMessage, CommSendInput } from "@/lib/comm/types";
import { commApi, uploadAttachment } from "./api";

export type LocalMessage = CommMessage & { status?: "sending" | "failed"; retry?: () => void };

export type Thread = { messages: LocalMessage[]; hasMore: boolean; loading: boolean; loaded: boolean };

export const COMM_READ_EVENT = "tb-comm-read";

type Status = "loading" | "ready" | "error";

const emptyThread = (): Thread => ({ messages: [], hasMore: false, loading: false, loaded: false });

function sortMessages(list: LocalMessage[]): LocalMessage[] {
  return [...list].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.id.localeCompare(b.id));
}

function mergeMessage(list: LocalMessage[], msg: LocalMessage): LocalMessage[] {
  const i = list.findIndex((m) => m.id === msg.id);
  if (i >= 0) {
    const next = [...list];
    next[i] = msg;
    return next;
  }
  return sortMessages([...list, msg]);
}

export function useComm() {
  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState("");
  const [me, setMe] = useState<CommMember | null>(null);
  const [team, setTeam] = useState<CommMember[]>([]);
  const [convs, setConvs] = useState<CommConversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [threads, setThreads] = useState<Record<string, Thread>>({});
  const [typing, setTyping] = useState<Record<string, Record<string, number>>>({});
  const [online, setOnline] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState("");
  const [pins, setPins] = useState<Record<string, LocalMessage[]>>({});

  const meRef = useRef<CommMember | null>(null);
  const activeRef = useRef<string | null>(null);
  const threadsRef = useRef<Record<string, Thread>>({});
  const typingChannel = useRef<RealtimeChannel | null>(null);
  const lastTyping = useRef(0);
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const readTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fetching = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  useEffect(() => {
    meRef.current = me;
  }, [me]);
  useEffect(() => {
    activeRef.current = activeId;
  }, [activeId]);
  useEffect(() => {
    threadsRef.current = threads;
  }, [threads]);

  const flash = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast((t) => (t === message ? "" : t)), 4000);
  }, []);

  const patchThread = useCallback((id: string, fn: (t: Thread) => Thread) => {
    setThreads((prev) => ({ ...prev, [id]: fn(prev[id] ?? emptyThread()) }));
  }, []);

  const upsertMessage = useCallback((msg: LocalMessage) => {
    setPins((prev) => {
      const cur = prev[msg.conversationId];
      if (!cur) return prev;
      const without = cur.filter((m) => m.id !== msg.id);
      const next = msg.pinnedAt && !msg.deletedAt ? [...without, msg].sort((a, b) => Date.parse(a.pinnedAt ?? "") - Date.parse(b.pinnedAt ?? "")) : without;
      return { ...prev, [msg.conversationId]: next };
    });
    setThreads((prev) => {
      const t = prev[msg.conversationId];
      if (!t || !t.loaded) return prev;
      return { ...prev, [msg.conversationId]: { ...t, messages: mergeMessage(t.messages, msg) } };
    });
  }, []);

  const refreshConvs = useCallback(() => {
    if (refreshTimer.current) clearTimeout(refreshTimer.current);
    refreshTimer.current = setTimeout(async () => {
      const res = await commApi.conversations();
      if (res.ok) setConvs(res.data);
    }, 350);
  }, []);

  const teamTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refreshTeam = useCallback(() => {
    if (teamTimer.current) clearTimeout(teamTimer.current);
    teamTimer.current = setTimeout(async () => {
      const res = await commApi.bootstrap();
      if (!res.ok) return;
      setTeam(res.data.team);
      setMe(res.data.me);
    }, 400);
  }, []);

  const fetchMessage = useCallback(
    (id: string, delay = 0, attempt = 0) => {
      const prev = fetching.current.get(id);
      if (prev) clearTimeout(prev);
      const timer = setTimeout(async () => {
        fetching.current.delete(id);
        const res = await commApi.message(id);
        if (!res.ok) return;
        upsertMessage(res.data);
        if (res.data.kind === "poll" && !res.data.poll && attempt < 3) fetchMessage(id, 700, attempt + 1);
      }, delay);
      fetching.current.set(id, timer);
    },
    [upsertMessage],
  );

  const markRead = useCallback(
    (id: string) => {
      if (readTimer.current) clearTimeout(readTimer.current);
      readTimer.current = setTimeout(async () => {
        if (document.hidden) return;
        const res = await commApi.patchConversation(id, { action: "read" });
        if (!res.ok) return;
        setConvs((prev) => prev.map((c) => (c.id === id ? { ...c, unread: 0 } : c)));
        window.dispatchEvent(new Event(COMM_READ_EVENT));
      }, 400);
    },
    [],
  );

  const loadThread = useCallback(
    async (id: string) => {
      const existing = threadsRef.current[id];
      if (existing && (existing.loaded || existing.loading)) return;
      patchThread(id, (t) => ({ ...t, loading: true }));
      const res = await commApi.messages(id);
      if (!res.ok) {
        patchThread(id, (t) => ({ ...t, loading: false }));
        flash(res.error);
        return;
      }
      patchThread(id, (t) => ({
        messages: sortMessages([...res.data.messages, ...t.messages.filter((m) => m.status)]),
        hasMore: res.data.hasMore,
        loading: false,
        loaded: true,
      }));
    },
    [patchThread, flash],
  );

  const loadOlder = useCallback(
    async (id: string) => {
      const t = threadsRef.current[id];
      if (!t || t.loading || !t.hasMore) return;
      const first = t.messages.find((m) => !m.status);
      if (!first) return;
      patchThread(id, (x) => ({ ...x, loading: true }));
      const res = await commApi.messages(id, first.createdAt);
      if (!res.ok) {
        patchThread(id, (x) => ({ ...x, loading: false }));
        flash(res.error);
        return;
      }
      patchThread(id, (x) => ({
        messages: sortMessages([...res.data.messages, ...x.messages.filter((m) => !res.data.messages.some((n) => n.id === m.id))]),
        hasMore: res.data.hasMore,
        loading: false,
        loaded: true,
      }));
    },
    [patchThread, flash],
  );

  const loadPins = useCallback(async (id: string) => {
    const res = await commApi.pins(id);
    if (res.ok) setPins((prev) => ({ ...prev, [id]: res.data }));
  }, []);

  const openConversation = useCallback(
    (id: string | null) => {
      setActiveId(id);
      if (!id) return;
      void loadThread(id);
      void loadPins(id);
      markRead(id);
    },
    [loadThread, loadPins, markRead],
  );

  useEffect(() => {
    let alive = true;
    (async () => {
      const res = await commApi.bootstrap();
      if (!alive) return;
      if (!res.ok) {
        setError(res.error);
        setStatus("error");
        return;
      }
      setMe(res.data.me);
      setTeam(res.data.team);
      setConvs(res.data.conversations);
      setStatus("ready");
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (status !== "ready" || !me) return;
    const sb = createClient();
    const myId = me.id;

    const onInsert = (row: { id: string; conversation_id: string; sender_id: string | null; kind: string }) => {
      refreshConvs();
      const t = threadsRef.current[row.conversation_id];
      if (t?.loaded) fetchMessage(row.id, row.sender_id === myId ? 0 : 350);
      if (row.sender_id !== myId && row.kind !== "system" && row.conversation_id === activeRef.current) markRead(row.conversation_id);
    };

    const db = sb
      .channel("comm-db")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "comm_messages" }, (p) => onInsert(p.new as Parameters<typeof onInsert>[0]))
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "comm_messages" }, (p) => {
        const row = p.new as { id: string; conversation_id: string };
        if (threadsRef.current[row.conversation_id]?.loaded) fetchMessage(row.id);
        refreshConvs();
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "comm_attachments" }, (p) => {
        const row = p.new as { message_id: string; conversation_id: string };
        if (threadsRef.current[row.conversation_id]?.loaded) fetchMessage(row.message_id, 250);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "comm_reactions" }, (p) => {
        const row = (p.eventType === "DELETE" ? p.old : p.new) as { message_id?: string; conversation_id?: string };
        if (row.message_id && row.conversation_id && threadsRef.current[row.conversation_id]?.loaded) fetchMessage(row.message_id, 80);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "comm_poll_votes" }, (p) => {
        const row = (p.eventType === "DELETE" ? p.old : p.new) as { poll_id?: string; conversation_id?: string };
        if (!row.poll_id || !row.conversation_id) return;
        const t = threadsRef.current[row.conversation_id];
        const msg = t?.messages.find((m) => m.poll?.id === row.poll_id);
        if (msg) fetchMessage(msg.id, 120);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "comm_polls" }, (p) => {
        const row = p.new as { message_id?: string; conversation_id?: string };
        if (row.message_id && row.conversation_id && threadsRef.current[row.conversation_id]?.loaded) fetchMessage(row.message_id, 300);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "comm_members" }, () => refreshTeam())
      .on("postgres_changes", { event: "*", schema: "public", table: "comm_participants" }, () => refreshConvs())
      .on("postgres_changes", { event: "*", schema: "public", table: "comm_conversations" }, () => refreshConvs())
      .subscribe();

    const typingCh = sb
      .channel("comm-typing", { config: { broadcast: { self: false } } })
      .on("broadcast", { event: "typing" }, ({ payload }) => {
        const p = payload as { conv: string; user: string };
        if (!p?.conv || !p?.user || p.user === myId) return;
        setTyping((prev) => ({ ...prev, [p.conv]: { ...(prev[p.conv] ?? {}), [p.user]: Date.now() + 3500 } }));
      })
      .subscribe();
    typingChannel.current = typingCh;

    const presence = sb.channel("comm-presence", { config: { presence: { key: myId } } });
    presence
      .on("presence", { event: "sync" }, () => setOnline(new Set(Object.keys(presence.presenceState()))))
      .on("presence", { event: "leave" }, () => window.setTimeout(refreshTeam, 1500))
      .subscribe(async (s) => {
        if (s === "SUBSCRIBED") await presence.track({ at: Date.now() });
      });

    const tick = window.setInterval(() => {
      const now = Date.now();
      setTyping((prev) => {
        let changed = false;
        const next: typeof prev = {};
        for (const [c, users] of Object.entries(prev)) {
          const alive = Object.fromEntries(Object.entries(users).filter(([, until]) => until > now));
          if (Object.keys(alive).length !== Object.keys(users).length) changed = true;
          if (Object.keys(alive).length > 0) next[c] = alive;
        }
        return changed ? next : prev;
      });
    }, 1000);

    const SEEN_URL = "/api/portal/comm/seen";
    const ping = () => {
      if (!document.hidden) void fetch(SEEN_URL, { method: "POST", keepalive: true }).catch(() => undefined);
    };
    const leave = () => {
      if (typeof navigator.sendBeacon === "function") navigator.sendBeacon(SEEN_URL);
    };
    ping();
    const heartbeat = window.setInterval(ping, 60000);
    window.addEventListener("pagehide", leave);

    const onVisible = () => {
      if (document.hidden) leave();
      if (!document.hidden) {
        ping();
        refreshConvs();
        if (activeRef.current) markRead(activeRef.current);
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);

    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
      window.clearInterval(tick);
      window.clearInterval(heartbeat);
      window.removeEventListener("pagehide", leave);
      leave();
      typingChannel.current = null;
      void sb.removeChannel(db);
      void sb.removeChannel(typingCh);
      void sb.removeChannel(presence);
      fetching.current.forEach((t) => clearTimeout(t));
      fetching.current.clear();
    };
  }, [status, me, refreshConvs, refreshTeam, fetchMessage, markRead]);

  const announceTyping = useCallback((conv: string) => {
    const ch = typingChannel.current;
    const myId = meRef.current?.id;
    if (!ch || !myId) return;
    const now = Date.now();
    if (now - lastTyping.current < 2500) return;
    lastTyping.current = now;
    void ch.send({ type: "broadcast", event: "typing", payload: { conv, user: myId } });
  }, []);

  const send = useCallback(
    async (convId: string, input: CommSendInput, opts: { localFiles?: CommAttachmentInput[]; replyPreview?: LocalMessage["replyTo"] } = {}) => {
      const myId = meRef.current?.id ?? "";
      const temp: LocalMessage = {
        id: `tmp-${crypto.randomUUID()}`,
        conversationId: convId,
        senderId: myId,
        kind: input.poll ? "poll" : "text",
        body: input.poll ? input.poll.question : input.body ?? "",
        replyTo: opts.replyPreview ?? null,
        editedAt: null,
        deletedAt: null,
        createdAt: new Date().toISOString(),
        attachments: (opts.localFiles ?? []).map((a, i) => ({ id: `tmpf-${i}`, name: a.name, mime: a.mime, size: a.size })),
        reactions: [],
        poll: null,
        pinnedAt: null,
        starred: false,
        status: "sending",
      };
      const attempt = async (tempId: string) => {
        patchThread(convId, (t) => ({ ...t, messages: t.messages.map((m) => (m.id === tempId ? { ...m, status: "sending", retry: undefined } : m)) }));
        const res = await commApi.send(convId, input);
        if (res.ok) {
          patchThread(convId, (t) => ({ ...t, messages: mergeMessage(t.messages.filter((m) => m.id !== tempId), res.data) }));
          setConvs((prev) =>
            prev
              .map((c) => (c.id === convId ? { ...c, lastMessageAt: res.data.createdAt, lastMessagePreview: previewOf(res.data.body, { poll: !!input.poll, files: input.attachments?.length }), unread: 0 } : c))
              .sort((a, b) => Number(b.pinned) - Number(a.pinned) || Date.parse(b.lastMessageAt) - Date.parse(a.lastMessageAt)),
          );
        } else {
          patchThread(convId, (t) => ({ ...t, messages: t.messages.map((m) => (m.id === tempId ? { ...m, status: "failed", retry: () => void attempt(tempId) } : m)) }));
          flash(res.error);
        }
      };
      patchThread(convId, (t) => ({ ...t, messages: sortMessages([...t.messages, temp]) }));
      await attempt(temp.id);
    },
    [patchThread, flash],
  );

  const uploadFiles = useCallback(async (convId: string, files: File[]): Promise<CommAttachmentInput[]> => {
    const out: CommAttachmentInput[] = [];
    for (const f of files) {
      const res = await uploadAttachment(convId, f);
      if (res.ok) out.push(res.data);
      else flash(res.error);
    }
    return out;
  }, [flash]);

  const edit = useCallback(
    async (msg: LocalMessage, body: string) => {
      const res = await commApi.edit(msg.id, body);
      if (res.ok) upsertMessage(res.data);
      else flash(res.error);
      return res.ok;
    },
    [upsertMessage, flash],
  );

  const remove = useCallback(
    async (msg: LocalMessage) => {
      const res = await commApi.remove(msg.id);
      if (res.ok) upsertMessage(res.data);
      else flash(res.error);
    },
    [upsertMessage, flash],
  );

  const react = useCallback(
    async (msg: LocalMessage, emoji: string) => {
      const myId = meRef.current?.id;
      if (!myId) return;
      upsertMessage({
        ...msg,
        reactions: (() => {
          const cur = msg.reactions.find((r) => r.emoji === emoji);
          if (!cur) return [...msg.reactions, { emoji, userIds: [myId] }];
          const ids = cur.userIds.includes(myId) ? cur.userIds.filter((u) => u !== myId) : [...cur.userIds, myId];
          return msg.reactions.map((r) => (r.emoji === emoji ? { ...r, userIds: ids } : r)).filter((r) => r.userIds.length > 0);
        })(),
      });
      const res = await commApi.react(msg.id, emoji);
      if (!res.ok) {
        flash(res.error);
        fetchMessage(msg.id);
      }
    },
    [upsertMessage, fetchMessage, flash],
  );

  const vote = useCallback(
    async (msg: LocalMessage, optionIds: string[]) => {
      const poll = msg.poll;
      if (!poll) return;
      upsertMessage({
        ...msg,
        poll: {
          ...poll,
          options: poll.options.map((o) => {
            const was = o.mine;
            const now = optionIds.includes(o.id);
            return { ...o, mine: now, votes: o.votes + (now ? 1 : 0) - (was ? 1 : 0) };
          }),
        },
      });
      const res = await commApi.vote(poll.id, optionIds);
      if (!res.ok) flash(res.error);
      fetchMessage(msg.id, 150);
    },
    [upsertMessage, fetchMessage, flash],
  );

  const closePoll = useCallback(
    async (msg: LocalMessage) => {
      if (!msg.poll) return;
      const res = await commApi.closePoll(msg.poll.id);
      if (!res.ok) flash(res.error);
      fetchMessage(msg.id);
    },
    [fetchMessage, flash],
  );

  const startDm = useCallback(
    async (userId: string) => {
      const res = await commApi.createDm(userId);
      if (!res.ok) {
        flash(res.error);
        return null;
      }
      setConvs((prev) => (prev.some((c) => c.id === res.data.id) ? prev : [res.data, ...prev]));
      openConversation(res.data.id);
      return res.data.id;
    },
    [openConversation, flash],
  );

  const startGroup = useCallback(
    async (input: { title: string; description?: string; memberIds: string[] }) => {
      const res = await commApi.createGroup(input);
      if (!res.ok) {
        flash(res.error);
        return null;
      }
      setConvs((prev) => (prev.some((c) => c.id === res.data.id) ? prev : [res.data, ...prev]));
      openConversation(res.data.id);
      return res.data.id;
    },
    [openConversation, flash],
  );

  const patchConv = useCallback(
    async (id: string, body: Record<string, unknown>) => {
      const res = await commApi.patchConversation(id, body);
      if (!res.ok) {
        flash(res.error);
        return false;
      }
      if (body.action === "leave") {
        setConvs((prev) => prev.filter((c) => c.id !== id));
        setActiveId((cur) => (cur === id ? null : cur));
      } else if (body.action === "mute" || body.action === "pin") {
        setConvs((prev) =>
          prev
            .map((c) => (c.id === id ? { ...c, ...(body.action === "mute" ? { muted: body.value === true } : { pinned: body.value === true }) } : c))
            .sort((a, b) => Number(b.pinned) - Number(a.pinned) || Date.parse(b.lastMessageAt) - Date.parse(a.lastMessageAt)),
        );
      } else {
        const next = res.data as CommConversation;
        if (next && "participants" in next) setConvs((prev) => prev.map((c) => (c.id === id ? next : c)));
        refreshConvs();
        if (threadsRef.current[id]?.loaded) {
          setThreads((prev) => ({ ...prev, [id]: { ...(prev[id] ?? emptyThread()), loaded: false } }));
          void commApi.messages(id).then((r) => {
            if (r.ok) patchThread(id, () => ({ messages: sortMessages(r.data.messages), hasMore: r.data.hasMore, loading: false, loaded: true }));
          });
        }
      }
      return true;
    },
    [flash, refreshConvs, patchThread],
  );

  const saveProfile = useCallback(
    async (body: { userId?: string; position?: string; bio?: string; availability?: string }) => {
      const res = await commApi.profile(body);
      if (!res.ok) {
        flash(res.error);
        return false;
      }
      refreshTeam();
      if (res.data) {
        const m = res.data;
        setTeam((prev) => prev.map((x) => (x.id === m.id ? m : x)));
        setMe((prev) => (prev && prev.id === m.id ? m : prev));
      }
      return true;
    },
    [flash, refreshTeam],
  );

  const pinMessage = useCallback(
    async (msg: LocalMessage, value: boolean) => {
      const res = await commApi.pin(msg.id, value);
      if (!res.ok) {
        flash(res.error);
        return;
      }
      upsertMessage({ ...msg, pinnedAt: value ? new Date().toISOString() : null });
      flash(value ? "Nachricht angeheftet." : "Nachricht gelöst.");
    },
    [upsertMessage, flash],
  );

  const starMessage = useCallback(
    async (msg: LocalMessage, value: boolean) => {
      upsertMessage({ ...msg, starred: value });
      const res = await commApi.star(msg.id, value);
      if (!res.ok) {
        upsertMessage({ ...msg, starred: !value });
        flash(res.error);
        return;
      }
      flash(value ? "Gespeichert." : "Aus Gespeichert entfernt.");
    },
    [upsertMessage, flash],
  );

  const markAllRead = useCallback(async () => {
    const unread = convs.filter((c) => c.unread > 0);
    await Promise.all(unread.map((c) => commApi.patchConversation(c.id, { action: "read" })));
    setConvs((prev) => prev.map((c) => ({ ...c, unread: 0 })));
    window.dispatchEvent(new Event(COMM_READ_EVENT));
    flash(unread.length > 0 ? "Alle Chats als gelesen markiert." : "Alles bereits gelesen.");
  }, [convs, flash]);

  const teamMap = useMemo(() => new Map(team.map((m) => [m.id, m])), [team]);

  return {
    status,
    error,
    me,
    team,
    teamMap,
    convs,
    activeId,
    threads,
    typing,
    online,
    toast,
    pins,
    saveProfile,
    pinMessage,
    starMessage,
    markAllRead,
    openConversation,
    loadOlder,
    send,
    uploadFiles,
    edit,
    remove,
    react,
    vote,
    closePoll,
    startDm,
    startGroup,
    patchConv,
    announceTyping,
    markRead,
    flash,
  };
}

export type Comm = ReturnType<typeof useComm>;
