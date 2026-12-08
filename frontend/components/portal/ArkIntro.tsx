"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LOGO_H, LOGO_S, drawDisc, loadLogoPoints, type LogoPoint } from "./ark-logo";
import { HUB_INTRO_KEY } from "./portal-data";
import styles from "./portal.module.css";

const T_BIG = 3.4;
const T_FLY = 4.8;
const T_VEIL_FROM = 5.5;
const T_VEIL_TO = 6.5;
const T_DONE = 7.1;
const T_SKIP = 4.2;

type Particle = LogoPoint & {
  x: number;
  y: number;
  vx: number;
  vy: number;
  dl: number;
  sp: number;
  st: number;
  z: number;
};

export default function ArkIntro() {
  const [host, setHost] = useState<HTMLElement | null>(null);
  const [play, setPlay] = useState(false);
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let seen = false;
    try {
      seen = window.sessionStorage.getItem(HUB_INTRO_KEY) === "1";
    } catch {}
    if (!still && !seen) {
      document.documentElement.dataset.hubIntro = "play";
      setHost(document.body);
      setPlay(true);
    }
    return () => {
      delete document.documentElement.dataset.hubIntro;
    };
  }, []);

  useEffect(() => {
    const cv = ref.current;
    if (!play || !host || !cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;

    let W = 0;
    let H = 0;
    let dpr = 1;
    let raf = 0;
    let t0 = performance.now();
    let ready = false;
    let alive = true;
    const parts: Particle[] = [];

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
    };
    resize();

    const finish = () => {
      alive = false;
      cancelAnimationFrame(raf);
      try {
        window.sessionStorage.setItem(HUB_INTRO_KEY, "1");
      } catch {}
      delete document.documentElement.dataset.hubIntro;
      setPlay(false);
    };

    loadLogoPoints().then((pts) => {
      if (!alive) return;
      pts.forEach((p, i) => {
        parts.push({
          ...p,
          x: W / 2 + (Math.random() - 0.5) * W * 1.4,
          y: H / 2 + (Math.random() - 0.5) * H * 1.4,
          vx: 0,
          vy: 0,
          dl: Math.random() * 0.8,
          sp: Math.acos(1 - (2 * (i + 0.5)) / pts.length),
          st: i * 2.39996,
          z: 0,
        });
      });
      t0 = performance.now();
      ready = true;
    });

    const onClick = () => {
      const t = (performance.now() - t0) / 1000;
      if (t < T_SKIP) t0 = performance.now() - T_SKIP * 1000;
    };
    window.addEventListener("resize", resize);
    cv.addEventListener("click", onClick);

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const cx = W / 2;
      const cy = H / 2;

      if (!ready) {
        ctx.fillStyle = "#1d1a17";
        ctx.fillRect(0, 0, W, H);
        return;
      }

      const t = Math.max(0, (now - t0) / 1000);
      if (t >= T_DONE) {
        finish();
        return;
      }

      const el = document.getElementById("hub-core-anchor");
      const rect = el ? el.getBoundingClientRect() : null;
      const core = rect && rect.width > 0 ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, r: rect.width / 2 } : null;

      const Rs = Math.min(W, H) * 0.2;
      const scBig = (Math.min(W, H) / LOGO_S) * 0.5;
      const scSmall = core ? (core.r * 1.45) / (LOGO_H * LOGO_S) : scBig;
      const sph = t < T_BIG;
      const settled = t >= T_FLY;
      const toCore = settled && core !== null;

      let alpha = 1;
      if (settled && !core) {
        alpha = Math.max(0, 1 - (t - T_FLY) / 0.8);
        if (alpha <= 0) {
          finish();
          return;
        }
      }
      ctx.globalAlpha = alpha;

      const veil = t < T_VEIL_FROM ? 1 : Math.max(0, 1 - (t - T_VEIL_FROM) / (T_VEIL_TO - T_VEIL_FROM));
      if (veil > 0) {
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * 0.7);
        g.addColorStop(0, "rgba(29,26,23," + veil + ")");
        g.addColorStop(1, "rgba(11,10,9," + veil + ")");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      }

      if (sph) {
        ctx.strokeStyle = "rgba(205,185,162,.25)";
        ctx.lineWidth = 1;
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.ellipse(cx, cy, Rs * 1.5 + i * 14, Rs * (0.35 + 0.1 * i), t * 0.4 * (i + 1) + i, 0, 6.28);
          ctx.stroke();
        }
      }

      const sc = toCore ? scSmall : scBig;
      const ox = toCore && core ? core.x : cx;
      const oy = toCore && core ? core.y : cy;
      const dotSize = t < T_FLY ? 2.6 : 2.6 + (1.7 - 2.6) * Math.min(1, (t - T_FLY) / 1.2);

      for (const q of parts) {
        let tx: number;
        let ty: number;
        if (sph) {
          const a = t * 0.9 + q.st;
          const w = 1 + 0.06 * Math.sin(t * 3 + q.sp);
          tx = cx + Math.sin(q.sp) * Math.cos(a) * Rs * w;
          ty = cy + Math.cos(q.sp) * Rs * w;
          q.z = Math.sin(q.sp) * Math.sin(a);
        } else {
          tx = ox + q.lx * sc;
          ty = oy + q.ly * sc;
          q.z = 0;
        }
        if (t > q.dl) {
          const k = sph ? 0.07 : 0.05;
          q.vx += (tx - q.x) * k;
          q.vy += (ty - q.y) * k;
        }
        q.vx *= 0.84;
        q.vy *= 0.84;
        q.x += q.vx;
        q.y += q.vy;
      }

      if (toCore && core) {
        const appear = Math.min(1, Math.max(0, (t - T_FLY) / 1.1));
        ctx.save();
        ctx.globalAlpha = alpha * appear;
        drawDisc(ctx, core.x, core.y, core.r, 0, 0);
        ctx.restore();
      }

      if (!sph) {
        ctx.fillStyle = "rgba(20,12,6,.35)";
        for (const q of parts) ctx.fillRect(q.x + 0.7, q.y + 1, dotSize * q.sz, dotSize * q.sz);
        ctx.fillStyle = "rgba(255,255,255,.96)";
        for (const q of parts) ctx.fillRect(q.x, q.y, dotSize * q.sz, dotSize * q.sz);
      } else {
        for (const q of parts) {
          const a = 0.35 + (0.65 * (q.z + 1)) / 2;
          const s = 1.2 + (q.z + 1) * 0.7;
          ctx.fillStyle = "rgba(255,240,225," + a + ")";
          ctx.fillRect(q.x, q.y, s, s);
        }
      }

      if (veil > 0.02) {
        const lx = cx;
        const ly = H - 70;
        const lr = 17;
        const p = Math.min(1, Math.max(0, (t - 0.3) / 2.6));
        const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        const c = Math.min(1, Math.max(0, (t - 2.95) / 0.4));
        ctx.save();
        ctx.globalAlpha = veil * alpha;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = "rgba(205,185,162,.25)";
        ctx.beginPath();
        ctx.arc(lx, ly, lr, 0, 6.28);
        ctx.stroke();
        ctx.strokeStyle = c > 0 ? "#ffffff" : "#cdb9a2";
        ctx.beginPath();
        ctx.arc(lx, ly, lr, -Math.PI / 2, -Math.PI / 2 + 6.2832 * Math.max(0.04, e));
        ctx.stroke();
        if (c > 0) {
          const pts: [number, number][] = [
            [-7, 0],
            [-2, 5.5],
            [8, -5.5],
          ];
          const l1 = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]);
          const l2 = Math.hypot(pts[2][0] - pts[1][0], pts[2][1] - pts[1][1]);
          let run = c * (l1 + l2);
          ctx.beginPath();
          ctx.moveTo(lx + pts[0][0], ly + pts[0][1]);
          const d1 = Math.min(run, l1);
          ctx.lineTo(lx + pts[0][0] + ((pts[1][0] - pts[0][0]) * d1) / l1, ly + pts[0][1] + ((pts[1][1] - pts[0][1]) * d1) / l1);
          run -= d1;
          if (run > 0) {
            const d2 = Math.min(run, l2);
            ctx.lineTo(lx + pts[1][0] + ((pts[2][0] - pts[1][0]) * d2) / l2, ly + pts[1][1] + ((pts[2][1] - pts[1][1]) * d2) / l2);
          }
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    };
    raf = requestAnimationFrame(frame);

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      cv.removeEventListener("click", onClick);
    };
  }, [play, host]);

  if (!play || !host) return null;
  return createPortal(<canvas ref={ref} className={styles.ark} aria-hidden="true" />, host);
}
