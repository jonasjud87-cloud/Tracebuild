"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { CommConversation, CommMember } from "@/lib/comm/types";
import { bodyLabel } from "@/lib/comm/util";
import { commApi } from "./api";
import { notificationsSupported, playPing, readPrefs } from "./notify-prefs";
import { COMM_READ_EVENT } from "./useComm";

type Row = { id: string; conversation_id: string; sender_id: string | null; kind: string };

export default function CommNotifier() {
  const pathname = usePathname();
  const router = useRouter();
  const pathRef = useRef(pathname);
  const routerRef = useRef(router);

  useEffect(() => {
    pathRef.current = pathname;
    routerRef.current = router;
  }, [pathname, router]);

  useEffect(() => {
    let alive = true;
    let me: CommMember | null = null;
    let team = new Map<string, CommMember>();
    let convs: CommConversation[] = [];
    let loadedAt = 0;
    const sb = createClient();
    let channel: ReturnType<typeof sb.channel> | null = null;

    const load = async () => {
      const res = await commApi.bootstrap();
      if (!alive || !res.ok) return false;
      me = res.data.me;
      team = new Map(res.data.team.map((m) => [m.id, m]));
      convs = res.data.conversations;
      loadedAt = Date.now();
      return true;
    };

    const viewing = (convId: string) => {
      const onComm = pathRef.current.startsWith("/portal/kommunikation");
      if (!onComm || document.hidden || !document.hasFocus()) return false;
      const params = new URLSearchParams(window.location.search);
      return params.get("tab") !== "mail" && params.get("c") === convId;
    };

    const handle = async (row: Row) => {
      if (!me || row.sender_id === me.id || row.kind === "system") return;
      window.dispatchEvent(new Event(COMM_READ_EVENT));
      const prefs = readPrefs();
      if (!prefs.notify && !prefs.sound) return;
      if (Date.now() - loadedAt > 60000 || !convs.some((c) => c.id === row.conversation_id)) await load();
      const conv = convs.find((c) => c.id === row.conversation_id);
      if (!alive || !me || !conv || conv.muted || me.availability === "busy") return;
      if (viewing(conv.id)) return;

      if (prefs.sound) playPing();

      const away = document.hidden || !document.hasFocus() || !pathRef.current.startsWith("/portal/kommunikation");
      if (!prefs.notify || !away || !notificationsSupported() || Notification.permission !== "granted") return;

      await new Promise((r) => setTimeout(r, 500));
      const res = await commApi.message(row.id);
      const sender = team.get(row.sender_id ?? "")?.name ?? "Neue Nachricht";
      let body = "Neue Nachricht";
      if (res.ok) {
        const m = res.data;
        if (m.deletedAt) return;
        body = bodyLabel(m.body).trim().slice(0, 140) || (m.poll ? `Abstimmung: ${m.poll.question}` : m.attachments[0] ? `Anhang: ${m.attachments[0].name}` : body);
      }
      const title = conv.kind === "group" ? `${sender} in ${conv.title ?? "Gruppe"}` : sender;
      try {
        const n = new Notification(title, { body, tag: conv.id });
        n.onclick = () => {
          window.focus();
          routerRef.current.push(`/portal/kommunikation?c=${conv.id}`);
          n.close();
        };
      } catch {}
    };

    void load().then((ok) => {
      if (!ok || !alive) return;
      channel = sb
        .channel("comm-notify")
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "comm_messages" }, (p) => void handle(p.new as Row))
        .subscribe();
    });

    return () => {
      alive = false;
      if (channel) void sb.removeChannel(channel);
    };
  }, []);

  return null;
}
