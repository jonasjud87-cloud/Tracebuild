"use client";

import { useEffect, useState } from "react";
import CommApp from "./CommApp";
import MailPlaceholder from "./MailPlaceholder";
import CommIcon from "./CommIcons";
import h from "./hub.module.css";

type Tab = "nachrichten" | "mail";

export default function KommunikationHub() {
  const [tab, setTab] = useState<Tab>("nachrichten");

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("tab") === "mail") setTab("mail");
  }, []);

  const select = (next: Tab) => {
    setTab(next);
    const url = new URL(window.location.href);
    if (next === "mail") url.searchParams.set("tab", "mail");
    else url.searchParams.delete("tab");
    window.history.replaceState(null, "", url);
  };

  return (
    <div className={h.hub}>
      <div className={h.switch} role="tablist" aria-label="Kommunikationsart">
        <button type="button" role="tab" aria-selected={tab === "nachrichten"} data-active={tab === "nachrichten" ? "true" : "false"} onClick={() => select("nachrichten")}>
          <CommIcon name="chat" />
          Nachrichten
        </button>
        <button type="button" role="tab" aria-selected={tab === "mail"} data-active={tab === "mail" ? "true" : "false"} onClick={() => select("mail")}>
          <CommIcon name="mail" />
          E-Mail
        </button>
      </div>
      <div className={h.pane} hidden={tab !== "nachrichten"}>
        <CommApp />
      </div>
      {tab === "mail" && (
        <div className={h.pane}>
          <MailPlaceholder />
        </div>
      )}
    </div>
  );
}
