"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, type Variants } from "framer-motion";
import CountUp from "./CountUp";
import PortalIcon from "./PortalIcon";
import { EVENTS, HUB_MODULES, KPIS, MAILS, OPEN_TASKS, TASKS, TOOLS, UNREAD_MAILS, type Task } from "./portal-data";
import styles from "./portal.module.css";

const HERO_IMAGE = "/landing/company/hub-hero.jpg";
const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const stagger: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.07, delayChildren: 0.08 } } };
const rise: Variants = { hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } } };
const pop: Variants = { hidden: { opacity: 0, scale: 0.9, y: 12 }, show: { opacity: 1, scale: 1, y: 0, transition: { type: "spring", stiffness: 240, damping: 24 } } };

const HUB = { x: 51, y: 47 };

function linePath(x: number, y: number) {
  const mx = (x + HUB.x) / 2;
  const my = (y + HUB.y) / 2;
  const bend = (HUB.x - x) * 0.18;
  return `M ${x} ${y} Q ${mx + bend} ${my - Math.abs(bend) * 0.4} ${HUB.x} ${HUB.y}`;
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
      <span className={styles.prio} data-prio={task.prio}>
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
          <motion.p variants={rise} className={styles.eyebrow}>
            Unternehmens-Hub
          </motion.p>
          <motion.h1 variants={rise} className={styles.heroTitle}>
            TRACEBUILD
          </motion.h1>
          <motion.p variants={rise} className={styles.lead}>
            Zentrale Steuerung für unser Unternehmen, unsere Produkte und unser Wachstum.
          </motion.p>
          <motion.span variants={rise} className={styles.sample}>
            Vorschau mit Beispieldaten
          </motion.span>
        </motion.div>

        <motion.div className={styles.stage} variants={stagger} initial="hidden" animate="show">
          <svg className={styles.lines} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {HUB_MODULES.map((m, i) => (
              <g key={m.slug}>
                <motion.path
                  d={linePath(m.x, m.y)}
                  className={styles.line}
                  vectorEffect="non-scaling-stroke"
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{ duration: 1.1, delay: 0.5 + i * 0.08, ease: EASE }}
                />
                <motion.path
                  d={linePath(m.x, m.y)}
                  className={styles.flow}
                  vectorEffect="non-scaling-stroke"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.8, delay: 1.4 + i * 0.08 }}
                />
              </g>
            ))}
          </svg>

          <div className={styles.hubPos}>
            <span className={styles.hubRing} />
            <span className={`${styles.hubRing} ${styles.hubRing2}`} />
          </div>

          {HUB_MODULES.map((m, i) => (
            <div key={m.slug} className={styles.modPos} style={{ left: `${m.x}%`, top: `${m.y}%` }}>
              <div className={styles.modFloat} style={{ animationDelay: `${i * -0.9}s` }}>
                <motion.div variants={pop} className={styles.modAnim}>
                  <Link href={`/portal/${m.slug}`} className={styles.modCard}>
                    <PortalIcon name={m.icon} className={styles.modIcon} />
                    <span className={styles.modText}>
                      <span className={styles.modLabel}>{m.label}</span>
                      <span className={styles.modSub}>{m.sub}</span>
                    </span>
                  </Link>
                </motion.div>
              </div>
            </div>
          ))}
        </motion.div>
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
                {UNREAD_MAILS} ungelesen <PortalIcon name="arrow" className={styles.panelArrow} />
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
                {openCount} offen <PortalIcon name="arrow" className={styles.panelArrow} />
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
                Diese Woche <PortalIcon name="arrow" className={styles.panelArrow} />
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
