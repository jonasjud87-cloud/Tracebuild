"use client";

import { useEffect, useRef, useState } from "react";
import { LOGO_H, LOGO_S, drawDisc, loadLogoPoints, type LogoPoint } from "./ark-logo";
import styles from "./portal.module.css";

type Dot = LogoPoint & { ox: number; oy: number; vx: number; vy: number };

type Props = { x: number; y: number; r: number; w: number; h: number };

export default function ArkCore({ x, y, r, w, h }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const dots = useRef<Dot[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    loadLogoPoints().then((pts) => {
      if (!alive) return;
      dots.current = pts.map((p) => ({ ...p, ox: 0, oy: 0, vx: 0, vy: 0 }));
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const cv = ref.current;
    if (!ready || !cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);

    const sc = (r * 1.45) / (LOGO_H * LOGO_S);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const mouse = { x: -999, y: -999 };
    let raf = 0;
    let running = false;
    let last = 0;
    let hov = 0;
    let target = 0;
    let dash = 0;
    let pulse = 0;

    const draw = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      drawDisc(ctx, x, y, r, hov, dash);

      const size = 1.7;
      const list = dots.current;
      ctx.fillStyle = "rgba(20,12,6,.35)";
      for (const q of list) ctx.fillRect(x + q.lx * sc + q.ox + 0.7, y + q.ly * sc + q.oy + 1, size * q.sz, size * q.sz);
      ctx.fillStyle = "rgba(255,255,255,.96)";
      for (const q of list) ctx.fillRect(x + q.lx * sc + q.ox, y + q.ly * sc + q.oy, size * q.sz, size * q.sz);

      if (hov > 0.02) {
        const p = pulse % 1;
        ctx.strokeStyle = "rgba(255,255,255," + 0.5 * (1 - p) * hov + ")";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(x, y, r + p * r * 0.9, 0, 6.28);
        ctx.stroke();
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      hov += (target - hov) * Math.min(1, dt * 9);
      if (hov < 0.003 && target === 0) hov = 0;
      dash += dt * 30 * hov;
      pulse += dt * 0.45 * hov;

      let energy = 0;
      const push = target === 1;
      for (const q of dots.current) {
        if (push) {
          const mx = x + q.lx * sc + q.ox - mouse.x;
          const my = y + q.ly * sc + q.oy - mouse.y;
          const md = Math.hypot(mx, my);
          if (md < 110 && md > 0) {
            const f = ((110 - md) / 110) * 3.5;
            q.vx += (mx / md) * f;
            q.vy += (my / md) * f;
          }
        }
        q.vx += -q.ox * 0.05;
        q.vy += -q.oy * 0.05;
        q.vx *= 0.84;
        q.vy *= 0.84;
        q.ox += q.vx;
        q.oy += q.vy;
        energy += Math.abs(q.vx) + Math.abs(q.vy) + Math.abs(q.ox) + Math.abs(q.oy);
      }
      draw();

      if (target === 0 && hov === 0 && energy < 0.5) {
        for (const q of dots.current) {
          q.ox = 0;
          q.oy = 0;
          q.vx = 0;
          q.vy = 0;
        }
        draw();
        running = false;
        return;
      }
      raf = requestAnimationFrame(tick);
    };

    const wake = () => {
      if (running) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };

    const onMove = (e: MouseEvent) => {
      const b = cv.getBoundingClientRect();
      mouse.x = e.clientX - b.left;
      mouse.y = e.clientY - b.top;
      const d = Math.hypot(mouse.x - x, mouse.y - y);
      const inside = d < r * 1.15;
      const next = inside ? 1 : 0;
      if (next !== target || inside) {
        target = next;
        if (!still) wake();
      }
    };
    const onLeave = () => {
      target = 0;
      if (!still) wake();
    };

    draw();
    if (!still) {
      window.addEventListener("mousemove", onMove);
      document.addEventListener("mouseleave", onLeave);
    }

    return () => {
      cancelAnimationFrame(raf);
      running = false;
      window.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseleave", onLeave);
    };
  }, [ready, x, y, r, w, h]);

  return <canvas ref={ref} className={styles.arkCore} style={{ width: w, height: h }} aria-hidden="true" />;
}
