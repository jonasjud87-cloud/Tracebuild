"use client";

import { useEffect, useState } from "react";
import CommIcon from "./CommIcons";
import ChatView from "./ChatView";
import ConversationList from "./ConversationList";
import GroupPanel from "./GroupPanel";
import NewChatDialog from "./NewChatDialog";
import { useComm } from "./useComm";
import c from "./comm.module.css";

export default function CommApp() {
  const comm = useComm();
  const [newOpen, setNewOpen] = useState(false);
  const [info, setInfo] = useState(false);

  const conv = comm.convs.find((x) => x.id === comm.activeId) ?? null;
  const unread = comm.convs.filter((x) => !x.muted).reduce((s, x) => s + x.unread, 0);

  useEffect(() => {
    const base = "Kommunikation - Unternehmens-Hub - Tracebuild";
    document.title = unread > 0 ? `(${unread}) ${base}` : base;
    return () => {
      document.title = "Unternehmens-Hub - Tracebuild";
    };
  }, [unread]);

  useEffect(() => {
    if (comm.status !== "ready") return;
    const id = new URLSearchParams(window.location.search).get("c");
    if (id && comm.convs.some((x) => x.id === id) && !comm.activeId) comm.openConversation(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [comm.status]);

  useEffect(() => {
    if (comm.activeId && !comm.convs.some((x) => x.id === comm.activeId)) comm.openConversation(null);
  }, [comm]);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (comm.activeId) url.searchParams.set("c", comm.activeId);
    else url.searchParams.delete("c");
    window.history.replaceState(null, "", url);
  }, [comm.activeId]);

  if (comm.status === "loading") {
    return (
      <div className={c.page}>
        <div className={c.state}>
          <span className={c.spinner} />
          <p>Kommunikation wird geladen …</p>
        </div>
      </div>
    );
  }

  if (comm.status === "error" || !comm.me) {
    return (
      <div className={c.page}>
        <div className={c.state}>
          <CommIcon name="info" className={c.emptyIcon} />
          <p>{comm.error || "Kommunikation konnte nicht geladen werden."}</p>
          <button type="button" className={c.primaryBtn} onClick={() => window.location.reload()}>
            Erneut versuchen
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={c.page}>
      <div className={c.app} data-view={conv ? "chat" : "list"} data-info={info && conv ? "true" : "false"}>
        <ConversationList comm={comm} onOpen={(id) => { comm.openConversation(id); setInfo(false); }} onNew={() => setNewOpen(true)} />
        {conv ? (
          <ChatView key={conv.id} comm={comm} conv={conv} onBack={() => comm.openConversation(null)} onInfo={() => setInfo((v) => !v)} infoOpen={info} />
        ) : (
          <section className={c.chat} data-empty="true">
            <div className={c.hero}>
              <span className={c.heroIcon}>
                <CommIcon name="chat" />
              </span>
              <h2>Kommunikation</h2>
              <p>Wähle einen Chat aus oder starte einen neuen. Direktnachrichten, Gruppen und Abstimmungen, alles an einem Ort.</p>
              <button type="button" className={c.primaryBtn} onClick={() => setNewOpen(true)}>
                Neuer Chat
              </button>
            </div>
          </section>
        )}
        {conv && info && <GroupPanel comm={comm} conv={conv} onClose={() => setInfo(false)} />}
      </div>
      {newOpen && <NewChatDialog comm={comm} onClose={() => setNewOpen(false)} />}
      {comm.toast && (
        <div className={c.toast} role="status">
          {comm.toast}
        </div>
      )}
    </div>
  );
}
