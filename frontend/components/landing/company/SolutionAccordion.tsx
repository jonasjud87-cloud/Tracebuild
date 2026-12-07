"use client";

import { useState, type CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import styles from "./Company.module.css";

export type Solution = {
  id: string;
  name: string;
  tag: string;
  status: string;
  accent: string;
  description: string;
  points: { label: string; text: string }[];
  href: string;
  cta: string;
  image: string;
  imageAlt: string;
};

export default function SolutionAccordion({ items }: { items: Solution[] }) {
  const [openId, setOpenId] = useState<string | null>(items[0]?.id ?? null);

  return (
    <ul className={styles.acc}>
      {items.map((s, i) => {
        const open = openId === s.id;
        return (
          <li key={s.id} className={styles.accItem} data-open={open ? "true" : "false"} style={{ "--accent": s.accent } as CSSProperties}>
            <h3 className={styles.accTitle}>
              <button
                type="button"
                id={`sol-head-${s.id}`}
                className={styles.accHead}
                aria-expanded={open}
                aria-controls={`sol-panel-${s.id}`}
                onClick={() => setOpenId(open ? null : s.id)}
              >
                <span className={styles.accNum}>{String(i + 1).padStart(2, "0")}</span>
                <Image src="/landing/logo-tb.svg" alt="" width={24} height={37} className={styles.accLogo} />
                <span className={styles.accName}>{s.name}</span>
                <span className={styles.accTag}>{s.tag}</span>
                <span className={styles.accStatus}>{s.status}</span>
                <span className={styles.accIcon} aria-hidden="true" />
              </button>
            </h3>
            <div id={`sol-panel-${s.id}`} role="region" aria-labelledby={`sol-head-${s.id}`} className={styles.accPanel}>
              <div className={styles.accPanelInner}>
                <div className={styles.accContent}>
                  <div className={styles.accBody}>
                    <p className={styles.accText}>{s.description}</p>
                    <ul className={styles.accPoints}>
                      {s.points.map((p) => (
                        <li key={p.label}>
                          <strong className={styles.accPointLabel}>{p.label}</strong> {p.text}
                        </li>
                      ))}
                    </ul>
                    <Link href={s.href} className={styles.accCta}>
                      {s.cta}
                    </Link>
                  </div>
                  <div className={styles.accMedia}>
                    <Image src={s.image} alt={s.imageAlt} fill sizes="(max-width: 800px) 100vw, 560px" className={styles.accImg} />
                  </div>
                </div>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
