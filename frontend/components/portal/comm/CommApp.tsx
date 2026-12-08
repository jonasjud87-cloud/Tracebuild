"use client";

import { useEffect, useMemo, useState } from "react";
import CommIcon from "./CommIcons";
import ChatView from "./ChatView";
import CommandsDialog from "./CommandsDialog";
import ProfileDialog from "./ProfileDialog";
import SavedDialog from "./SavedDialog";
import { COMM_INSERT_EVENT, type CommUi } from "./commands";
import ConversationList from "./ConversationList";
import GroupPanel from "./GroupPanel";
import NewChatDialog from "./NewChatDialog";
import { useComm } from "./useComm";
import c from "./comm.module.css";

export default function CommApp() {
  const comm = useComm();
  const [newOpen, setNewOpen] = useState<{ tab: "dm" | "group"; title: string } | null>(null);
  const [saved, setSaved] = useState(false);
  const [help, setHelp] = useState(false);
  const [profile, setProfile] = useState<string | null>(null);
  const [searchSeed, setSearchSeed] = useState<{ q: string; n: number } | null>(null);
  const [info, setInfo] = useState(false);

  const conv = comm.convs.find((x) => x.id === comm.activeId) ?? null;
  const ui: CommUi = useMemo(
    () => ({
      openNew: (tab = "dm", title = "") => setNewOpen({ tab, title }),
      openSaved: () => setSaved(true),
      openHelp: () => setHelp(true),
      openProfile: (id) => setProfile(id),
      search: (q) => {
        comm.openConversation(null);
        setSearchSeed((cur) => ({ q, n: (cur?.n ?? 0) + 1 }));
      },
      toggleInfo: (show) => setInfo((v) => (show === undefined ? !v : show)),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [comm.openConversation],
  );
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
        <ConversationList comm={comm} ui={ui} searchSeed={searchSeed} onOpen={(id) => { comm.openConversation(id); setInfo(false); }} onNew={() => setNewOpen({ tab: "dm", title: "" })} />
        {conv ? (
          <ChatView key={conv.id} comm={comm} conv={conv} ui={ui} onBack={() => comm.openConversation(null)} onInfo={() => setInfo((v) => !v)} infoOpen={info} />
        ) : (
          <section className={c.chat} data-empty="true">
            <div className={c.hero}>
              <span className={c.heroIcon}>
                <CommIcon name="chat" />
              </span>
              <h2>Kommunikation</h2>
              <p>Wähle einen Chat aus oder starte einen neuen. Direktnachrichten, Gruppen und Abstimmungen, alles an einem Ort.</p>
              <button type="button" className={c.primaryBtn} onClick={() => setNewOpen({ tab: "dm", title: "" })}>
                Neuer Chat
              </button>
            </div>
          </section>
        )}
        {conv && info && <GroupPanel comm={comm} conv={conv} ui={ui} onClose={() => setInfo(false)} />}
      </div>
      {newOpen && <NewChatDialog comm={comm} initialTab={newOpen.tab} initialTitle={newOpen.title} onClose={() => setNewOpen(null)} />}
      {saved && <SavedDialog comm={comm} onClose={() => setSaved(false)} onOpen={(id) => { comm.openConversation(id); setInfo(false); }} />}
      {help && <CommandsDialog conv={conv} onClose={() => setHelp(false)} onPick={conv ? (t) => window.dispatchEvent(new CustomEvent(COMM_INSERT_EVENT, { detail: t })) : undefined} />}
      {profile && <ProfileDialog comm={comm} userId={profile} onClose={() => setProfile(null)} onMessage={(id) => { void comm.startDm(id); setInfo(false); }} />}
      {comm.toast && (
        <div className={c.toast} role="status">
          {comm.toast}
        </div>
      )}
    </div>
  );
}
