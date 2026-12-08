"use client";

import { useEffect, useState } from "react";
import CommApp from "./CommApp";
import CommIcon from "./CommIcons";
import MailPlaceholder from "./MailPlaceholder";
import { commApi } from "./api";
import { COMM_READ_EVENT } from "./useComm";
import h from "./hub.module.css";

type View = "choose" | "nachrichten" | "mail";

export default function KommunikationHub() {
  const [view, setView] = useState<View>("choose");
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("tab") === "mail") setView("mail");
    else if (params.get("tab") === "nachrichten" || params.get("c")) setView("nachrichten");
  }, []);

  useEffect(() => {
    if (view !== "choose") return;
    let alive = true;
    const load = async () => {
      const res = await commApi.unread();
      if (alive && res.ok) setUnread(res.data.total);
    };
    void load();
    window.addEventListener(COMM_READ_EVENT, load);
    return () => {
      alive = false;
      window.removeEventListener(COMM_READ_EVENT, load);
    };
  }, [view]);

  const go = (next: View) => {
    setView(next);
    const url = new URL(window.location.href);
    url.searchParams.delete("c");
    if (next === "choose") url.searchParams.delete("tab");
    else url.searchParams.set("tab", next);
    window.history.replaceState(null, "", url);
  };

  if (view === "choose") {
    return (
      <div className={h.choose}>
        <div className={h.chooseInner}>
          <h1>Kommunikation</h1>
          <p>Womit möchtest du starten?</p>
          <div className={h.cards}>
            <button type="button" className={h.card} onClick={() => go("nachrichten")}>
              <span className={h.cardIcon}>
                <CommIcon name="chat" />
                {unread > 0 && <b>{unread > 99 ? "99+" : unread}</b>}
              </span>
              <strong>Nachrichten</strong>
              <span>Direktnachrichten, Gruppen und Abstimmungen im Team.</span>
              <em>Öffnen</em>
            </button>
            <button type="button" className={h.card} onClick={() => go("mail")}>
              <span className={h.cardIcon} data-soft="true">
                <CommIcon name="mail" />
              </span>
              <strong>E-Mail</strong>
              <span>Das gemeinsame Postfach des Teams.</span>
              <em data-soon="true">Bald verfügbar</em>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={h.hub}>
      <button type="button" className={h.back} onClick={() => go("choose")}>
        <CommIcon name="back" />
        Kommunikation
        <span>{view === "mail" ? "E-Mail" : "Nachrichten"}</span>
      </button>
      {view === "nachrichten" ? <CommApp /> : <MailPlaceholder />}
    </div>
  );
}
