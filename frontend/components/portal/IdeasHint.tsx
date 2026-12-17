"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { fetchJson } from "@/lib/fetch-json";
import PortalIcon from "./PortalIcon";
import styles from "./portal.module.css";

/** Kachel auf der Hub-Startseite: offene Bewertungen im Ideen-Radar. Bei 0 oder Fehler nichts. */
export default function IdeasHint() {
  const [toRate, setToRate] = useState(0);

  useEffect(() => {
    let alive = true;
    void fetchJson<{ toRate: number }>("/api/portal/ideas/summary", { timeoutMs: 10_000 }).then((r) => {
      if (alive && r.ok && typeof r.data.toRate === "number") setToRate(r.data.toRate);
    });
    return () => {
      alive = false;
    };
  }, []);

  if (toRate <= 0) return null;
  return (
    <Link href="/portal/entwicklung" className={styles.ideasHint}>
      <PortalIcon name="sparkle" className={styles.ideasHintIcon} />
      <span>
        <strong>{toRate === 1 ? "1 neue Idee" : `${toRate} neue Ideen`}</strong> zu bewerten
      </span>
      <PortalIcon name="arrow" className={styles.ideasHintArrow} />
    </Link>
  );
}
