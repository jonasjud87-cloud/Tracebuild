"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import styles from "./intro.module.css";

// Ladebild beim Neuladen, Vorhang beim Wechsel zwischen Unternehmen und Architect
const SEITEN = ["/", "/architekt"];
let gezeigt = false;
let wechsel = false;

export default function Intro() {
  const pfad = usePathname();
  const router = useRouter();
  const [start] = useState(() => (!gezeigt ? "intro" : wechsel ? "auf" : null));
  const [ziel, setZiel] = useState<string | null>(null);

  useEffect(() => {
    gezeigt = true;
    wechsel = false;
    let timer: number | undefined;
    const klick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element).closest?.("a");
      if (!a || a.target === "_blank") return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname === location.pathname || !SEITEN.includes(url.pathname)) return;
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      e.preventDefault();
      wechsel = true;
      setZiel(url.pathname);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => router.push(url.pathname + url.hash), 600);
    };
    document.addEventListener("click", klick, true);
    return () => {
      document.removeEventListener("click", klick, true);
      window.clearTimeout(timer);
    };
  }, [router]);

  const art = ziel ? "zu" : start;
  if (!art) return null;
  return (
    <div key={art} className={`${styles.intro} ${art === "intro" ? "" : styles[art]}`} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/landing/site/logo-white.png" alt="" />
      {art === "intro" ? <span /> : <b>{(ziel ?? pfad) === "/architekt" ? "Architect" : "Unternehmen"}</b>}
    </div>
  );
}
