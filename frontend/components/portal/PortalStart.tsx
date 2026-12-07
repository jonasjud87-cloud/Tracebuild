"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, type Variants } from "framer-motion";
import CountUp from "./CountUp";
import PortalIcon from "./PortalIcon";
import { EVENTS, HUB_IMAGE, HUB_MODULES, KPIS, MAILS, OPEN_TASKS, TASKS, TOOLS, UNREAD_MAILS, type HubModule, type Task } from "./portal-data";
import styles from "./portal.module.css";

const HERO_IMAGE = "/landing/company/hub-building.jpg";
const IMAGE_Y = 0.45;
const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const stagger: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.07, delayChildren: 0.08 } } };
const rise: Variants = { hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } } };
const pop: Variants = { hidden: { opacity: 0, scale: 0.9, y: 12 }, show: { opacity: 1, scale: 1, y: 0, transition: { type: "spring", stiffness: 240, damping: 24 } } };

type Placed = { m: HubModule; cx: number; cy: number; sx: number; sy: number; dot: { x: number; y: number }; path: string };
type Stage = { w: number; h: number; compact: boolean; cardW: number; cardH: number; items: Placed[] };

function layoutStage(w: number, h: number): Stage {
  const s = Math.max(w / HUB_IMAGE.width, h / HUB_IMAGE.height);
  const ox = (w - HUB_IMAGE.width * s) / 2;
  const oy = (h - HUB_IMAGE.height * s) * IMAGE_Y;
  const at = (x: number, y: number) => ({ x: ox + x * s, y: oy + y * s });

  const compact = h < 470;
  const cardH = compact ? 54 : 76;
  const cardW = compact ? 214 : 250;
  const margin = 16;
  const bottom = h - 14;
  const spread = (from: number, count: number) => {
    const last = bottom - cardH / 2;
    const first = Math.min(from + cardH / 2, last - (count - 1) * (cardH + 10));
    return (i: number) => first + ((last - first) / (count - 1)) * i;
  };
  const leftY = spread(compact ? 188 : 204, 3);
  const rightY = spread(84, 3);

  const items = HUB_MODULES.map((m): Placed => {
    const dot = at(m.room.x, m.room.y);
    let cx: number;
    let cy: number;
    let sx: number;
    let sy: number;
    let path: string;
    if (m.side === "left") {
      cx = margin + cardW / 2;
      cy = leftY(m.order);
      sx = margin + cardW;
      sy = cy;
      path = `M ${sx} ${sy} Q ${(sx + dot.x) / 2} ${sy} ${dot.x} ${dot.y}`;
    } else if (m.side === "right") {
      cx = w - margin - cardW / 2;
      cy = rightY(m.order);
      sx = w - margin - cardW;
      sy = cy;
      path = `M ${sx} ${sy} Q ${(sx + dot.x) / 2} ${sy} ${dot.x} ${dot.y}`;
    } else {
      cx = Math.min(Math.max(dot.x, cardW / 2 + margin), w - cardW / 2 - margin);
      cy = 14 + cardH / 2;
      sx = cx;
      sy = cy + cardH / 2;
      path = `M ${sx} ${sy} Q ${sx} ${(sy + dot.y) / 2} ${dot.x} ${dot.y}`;
    }
    return { m, cx, cy, sx, sy, dot, path };
  });
  return { w, h, compact, cardW, cardH, items };
}

function useStage(ref: React.RefObject<HTMLDivElement>) {
  const [stage, setStage] = useState<Stage | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w > 0 && h > 0) setStage(layoutStage(w, h));
    };
    const ro = new ResizeObserver(() => {
      if (!frame) frame = requestAnimationFrame(measure);
    });
    ro.observe(el);
    measure();
    return () => {
      ro.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, [ref]);
  return stage;
}

function ModuleCard({ m, compact }: { m: HubModule; compact: boolean }) {
  return (
    <Link href={`/portal/${m.slug}`} className={styles.modCard} data-compact={compact ? "true" : "false"}>
      <PortalIcon name={m.icon} className={styles.modIcon} />
      <span className={styles.modText}>
        <span className={styles.modLabel}>{m.label}</span>
        {!compact && <span className={styles.modSub}>{m.sub}</span>}
      </span>
    </Link>
  );
}

function HeroStage() {
  const ref = useRef<HTMLDivElement>(null);
  const stage = useStage(ref);
  const grid = stage !== null && stage.w < 900;

  return (
    <motion.div ref={ref} className={styles.stage} data-grid={grid ? "true" : "false"} variants={stagger} initial="hidden" animate="show">
      {stage && !grid && (
        <>
          <svg className={styles.lines} width={stage.w} height={stage.h} viewBox={`0 0 ${stage.w} ${stage.h}`} aria-hidden="true">
            {stage.items.map((it, i) => (
              <g key={it.m.slug}>
                <motion.path
                  d={it.path}
                  className={styles.line}
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{ duration: 1, delay: 0.5 + i * 0.08, ease: EASE }}
                />
                <motion.path d={it.path} className={styles.flow} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8, delay: 1.3 + i * 0.08 }} />
                <motion.g initial={{ opacity: 0, scale: 0 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: "spring", stiffness: 300, damping: 18, delay: 0.9 + i * 0.08 }} style={{ transformOrigin: `${it.dot.x}px ${it.dot.y}px` }}>
                  <circle cx={it.dot.x} cy={it.dot.y} r="4.5" className={styles.dot} />
                  <circle cx={it.dot.x} cy={it.dot.y} r="4.5" className={styles.dotRing} style={{ animationDelay: `${i * -0.5}s` }} />
                </motion.g>
              </g>
            ))}
          </svg>
          {stage.items.map((it, i) => {
            const pos: React.CSSProperties =
              it.m.side === "left"
                ? { left: it.cx - stage.cardW / 2, top: it.cy }
                : it.m.side === "right"
                  ? { right: stage.w - (it.cx + stage.cardW / 2), top: it.cy }
                  : { left: it.cx, top: it.cy };
            return (
              <div key={it.m.slug} className={styles.modPos} data-side={it.m.side} style={pos}>
                <div className={styles.modFloat} style={{ animationDelay: `${i * -0.9}s` }}>
                  <motion.div variants={pop} className={styles.modAnim}>
                    <ModuleCard m={it.m} compact={stage.compact} />
                  </motion.div>
                </div>
              </div>
            );
          })}
        </>
      )}
      {grid &&
        HUB_MODULES.map((m) => (
          <motion.div key={m.slug} variants={pop} className={styles.modAnim}>
            <ModuleCard m={m} compact={false} />
          </motion.div>
        ))}
    </motion.div>
  );
}

function TaskRow({ task, done, onToggle }: { task: Task; done: boolean; onToggle: () => void }) {
  return (
    <motion.li layout transition={{ type: "spring", stiffness: 420, damping: 38 }} className={styles.task} data-done={done ? "true" : "false"}>
      <button type="button" className={styles.check} onClick={onToggle} aria-pressed={done} aria-label={`${task.title} ${done ? "wieder öffnen" : "erledigen"}`}>
        <svg viewBox="0 0 16 16" className={styles.checkSvg} aria-hidden="true">
          <motion.path
            d="M3.5 8.4l2.9 2.9 6-6.4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={false}
            animate={{ pathLength: done ? 1 : 0, opacity: done ? 1 : 0 }}
            transition={{ duration: 0.28, ease: EASE }}
          />
        </svg>
      </button>
      <span className={styles.taskTitle}>{task.title}</span>
      <span className={styles.prio} data-prio={task.prio} title={task.prio} aria-label={`Priorität ${task.prio}`}>
        {task.prio}
      </span>
    </motion.li>
  );
}

export default function PortalStart() {
  const [done, setDone] = useState<Set<string>>(new Set());

  const toggle = (id: string) =>
    setDone((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const shown = TASKS.slice(0, 4);
  const ordered = [...shown].sort((a, b) => Number(done.has(a.id)) - Number(done.has(b.id)));
  const openCount = OPEN_TASKS - done.size;

  return (
    <div className={styles.start}>
      <section className={styles.hero}>
        <div className={styles.heroBg} aria-hidden="true">
          <Image src={HERO_IMAGE} alt="" fill sizes="50vw" className={styles.heroAmbient} />
          <div className={styles.heroSharp}>
            <Image src={HERO_IMAGE} alt="" fill priority sizes="100vw" className={styles.heroImg} />
          </div>
          <div className={styles.heroShade} />
        </div>

        <motion.div className={styles.heroHead} variants={stagger} initial="hidden" animate="show">
          <motion.div variants={rise} className={styles.eyebrowRow}>
            <p className={styles.eyebrow}>Unternehmens-Hub</p>
            <span className={styles.sample}>Beispieldaten</span>
          </motion.div>
          <motion.h1 variants={rise} className={styles.heroTitle}>
            TRACEBUILD
          </motion.h1>
          <motion.p variants={rise} className={styles.lead}>
            Zentrale Steuerung für Unternehmen und Produkte.
          </motion.p>
        </motion.div>

        <HeroStage />
      </section>

      <div className={styles.content}>
        <motion.div className={styles.kpis} variants={stagger} initial="hidden" whileInView="show" viewport={{ once: true, margin: "-60px" }}>
          {KPIS.map((k) => (
            <motion.div key={k.label} variants={rise} className={styles.kpi}>
              <PortalIcon name={k.icon} className={styles.kpiIcon} />
              <span className={styles.kpiBody}>
                <span className={styles.kpiTop}>
                  <span className={styles.kpiLabel}>{k.label}</span>
                  <span className={styles.delta} data-tone={k.tone}>
                    {k.tone === "up" ? "↗" : "↔"} {k.delta}
                  </span>
                </span>
                <span className={styles.kpiValue}>
                  <CountUp value={k.value} prefix={k.prefix} />
                </span>
              </span>
            </motion.div>
          ))}
        </motion.div>

        <motion.div className={styles.panels} variants={stagger} initial="hidden" whileInView="show" viewport={{ once: true, margin: "-60px" }}>
          <motion.section variants={rise} className={styles.panel} aria-labelledby="p-mail">
            <header className={styles.panelHead}>
              <PortalIcon name="mail" className={styles.panelIcon} />
              <h2 id="p-mail" className={styles.panelTitle}>
                Mail
              </h2>
              <Link href="/portal/kommunikation" className={styles.panelLink}>
                <span className={styles.panelNum}>{UNREAD_MAILS}</span>
                <span className={styles.panelWord}>ungelesen</span> <PortalIcon name="arrow" className={styles.panelArrow} />
              </Link>
            </header>
            <ul className={styles.mailList}>
              {MAILS.map((m) => (
                <li key={m.id} className={styles.mailRow}>
                  <span className={styles.mailDot} data-unread={m.unread ? "true" : "false"} aria-hidden="true" />
                  <span className={styles.mailText}>
                    <span className={styles.mailFrom}>{m.from}</span>
                    <span className={styles.mailSubject}>{m.subject}</span>
                  </span>
                  <span className={styles.mailTime}>{m.time}</span>
                </li>
              ))}
            </ul>
          </motion.section>

          <motion.section variants={rise} className={styles.panel} aria-labelledby="p-tasks">
            <header className={styles.panelHead}>
              <PortalIcon name="check" className={styles.panelIcon} />
              <h2 id="p-tasks" className={styles.panelTitle}>
                Aufgaben
              </h2>
              <Link href="/portal/aufgaben" className={styles.panelLink}>
                <span className={styles.panelNum}>{openCount}</span>
                <span className={styles.panelWord}>offen</span> <PortalIcon name="arrow" className={styles.panelArrow} />
              </Link>
            </header>
            <ul className={styles.taskList}>
              {ordered.map((t) => (
                <TaskRow key={t.id} task={t} done={done.has(t.id)} onToggle={() => toggle(t.id)} />
              ))}
            </ul>
          </motion.section>

          <motion.section variants={rise} className={styles.panel} aria-labelledby="p-cal">
            <header className={styles.panelHead}>
              <PortalIcon name="calendar" className={styles.panelIcon} />
              <h2 id="p-cal" className={styles.panelTitle}>
                Kalender
              </h2>
              <span className={styles.panelMeta}>
                <span className={styles.panelWord}>Diese Woche</span> <PortalIcon name="arrow" className={styles.panelArrow} />
              </span>
            </header>
            <ul className={styles.eventList}>
              {EVENTS.map((e) => (
                <li key={e.id} className={styles.event}>
                  <span className={styles.eventDate}>
                    <span className={styles.eventDay}>{e.day}</span>
                    <span className={styles.eventNum}>{e.date}</span>
                  </span>
                  <span className={styles.eventBar} data-tone={e.tone} aria-hidden="true" />
                  <span className={styles.eventText}>
                    <span className={styles.eventTitle}>{e.title}</span>
                    <span className={styles.eventTime}>{e.time}</span>
                  </span>
                </li>
              ))}
            </ul>
          </motion.section>

          <motion.section variants={rise} className={styles.panel} aria-labelledby="p-tools">
            <header className={styles.panelHead}>
              <PortalIcon name="rocket" className={styles.panelIcon} />
              <h2 id="p-tools" className={styles.panelTitle}>
                Schnellzugriff
              </h2>
            </header>
            <div className={styles.toolGrid}>
              {TOOLS.map((t) => (
                <a key={t.label} href={t.href} target="_blank" rel="noopener noreferrer" className={styles.tool}>
                  <PortalIcon name={t.icon} className={styles.toolIcon} />
                  {t.label}
                </a>
              ))}
              <Link href="/portal/ressourcen" className={`${styles.tool} ${styles.toolAdd}`}>
                <PortalIcon name="plus" className={styles.toolIcon} />
                Hinzufügen
              </Link>
            </div>
          </motion.section>
        </motion.div>
      </div>
    </div>
  );
}
