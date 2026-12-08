"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { HUB_INTRO_KEY } from "./portal-data";
import styles from "./portal.module.css";

const S = 190;
const STEP = 2;
const MASK = "/landing/logo-mask.svg";
const MASK_RATIO = 612 / 934;
const T_BIG = 3.4;
const T_FLY = 5.2;
const T_VEIL_FROM = 3.3;
const T_VEIL_TO = 4.6;
const T_DONE = 6.8;
const T_SKIP = 4.7;

type Particle = {
  lx: number;
  ly: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  ph: number;
  dl: number;
  sp: number;
  st: number;
  z: number;
};

export default function ArkIntro() {
  const [host, setHost] = useState<HTMLElement | null>(null);
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    setHost(document.body);
  }, []);

  useEffect(() => {
    const cv = ref.current;
    if (!host || !cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let seen = false;
    try {
      seen = window.sessionStorage.getItem(HUB_INTRO_KEY) === "1";
    } catch {}
    const intro = !still && !seen;
    const tStart = intro ? 0 : T_FLY;

    cv.style.zIndex = intro ? "300" : "39";
    cv.style.pointerEvents = intro ? "auto" : "none";

    let W = 0;
    let H = 0;
    let dpr = 1;
    let raf = 0;
    let t0 = performance.now();
    let active = intro;
    let ready = false;
    const parts: Particle[] = [];
    const mouse = { x: -999, y: -999 };

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
    };
    resize();

    const finish = () => {
      active = false;
      cv.style.zIndex = "39";
      cv.style.pointerEvents = "none";
      try {
        window.sessionStorage.setItem(HUB_INTRO_KEY, "1");
      } catch {}
    };

    const img = new Image();
    img.onload = () => {
      const o = document.createElement("canvas");
      o.width = S;
      o.height = S;
      const c = o.getContext("2d");
      if (!c) return;
      const ih = S * 0.95;
      const iw = ih * MASK_RATIO;
      c.drawImage(img, (S - iw) / 2, (S - ih) / 2, iw, ih);
      const d = c.getImageData(0, 0, S, S).data;
      for (let y = 0; y < S; y += STEP) {
        for (let x = 0; x < S; x += STEP) {
          if (d[(y * S + x) * 4 + 3] > 128) {
            parts.push({
              lx: x - S / 2,
              ly: y - S / 2,
              x: W / 2 + (Math.random() - 0.5) * W * 1.4,
              y: H / 2 + (Math.random() - 0.5) * H * 1.4,
              vx: 0,
              vy: 0,
              ph: Math.random() * 6.28,
              dl: Math.random() * 0.8,
              sp: 0,
              st: 0,
              z: 0,
            });
          }
        }
      }
      const n = parts.length;
      parts.forEach((q, i) => {
        q.sp = Math.acos(1 - (2 * (i + 0.5)) / n);
        q.st = i * 2.39996;
      });
      t0 = performance.now();
      ready = true;
    };
    img.src = MASK;

    const onMove = (e: MouseEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    };
    const onLeave = () => {
      mouse.x = -999;
      mouse.y = -999;
    };
    const onClick = () => {
      if (!active) return;
      const t = tStart + (performance.now() - t0) / 1000;
      if (t < T_SKIP) t0 = performance.now() - (T_SKIP - tStart) * 1000;
    };
    window.addEventListener("resize", resize);
    window.addEventListener("mousemove", onMove);
    document.addEventListener("mouseleave", onLeave);
    cv.addEventListener("click", onClick);

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      const cx = W / 2;
      const cy = H / 2;
      const t = still ? 99 : tStart + Math.max(0, (now - t0) / 1000);

      if (!ready) {
        if (intro) {
          ctx.fillStyle = "#1d1a17";
          ctx.fillRect(0, 0, W, H);
        }
        return;
      }

      const el = document.getElementById("hub-core-anchor");
      const rect = el ? el.getBoundingClientRect() : null;
      const core = rect && rect.width > 0 ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, r: rect.width / 2 } : null;

      const Rs = Math.min(W, H) * 0.2;
      const scBig = Math.min(W, H) / S * 0.5;
      const scSmall = core ? (core.r * 1.45) / (0.95 * S) : scBig;
      const sph = intro && t < T_BIG;
      const settled = t >= T_FLY;
      const toCore = settled && core !== null;

      if (active && t >= T_DONE) finish();

      let alpha = 1;
      if (settled && !core) {
        alpha = Math.max(0, 1 - (t - T_FLY) / 0.8);
        if (alpha <= 0) {
          if (active) finish();
          ctx.clearRect(0, 0, W, H);
          cancelAnimationFrame(raf);
          return;
        }
      }
      ctx.globalAlpha = alpha;

      const veil = intro ? (t < T_VEIL_FROM ? 1 : Math.max(0, 1 - (t - T_VEIL_FROM) / (T_VEIL_TO - T_VEIL_FROM))) : 0;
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
      const calm = t >= T_FLY + 0.8;
      const dotSize = t < T_FLY ? 2.6 : 2.6 + (1.7 - 2.6) * Math.min(1, (t - T_FLY) / 1.2);

      for (const q of parts) {
        let tx: number;
        let ty: number;
        if (sph) {
          const a = t * 0.9 + q.st;
          const w = 1 + 0.06 * Math.sin(t * 3 + q.ph);
          tx = cx + Math.sin(q.sp) * Math.cos(a) * Rs * w;
          ty = cy + Math.cos(q.sp) * Rs * w;
          q.z = Math.sin(q.sp) * Math.sin(a);
        } else {
          tx = ox + q.lx * sc + Math.sin(t * 1.2 + q.ph) * 1.2;
          ty = oy + q.ly * sc + Math.cos(t * 1.1 + q.ph) * 1.2;
          q.z = 0;
        }
        if (still) {
          q.x = tx;
          q.y = ty;
          continue;
        }
        if (t > q.dl) {
          const k = sph ? 0.07 : 0.05;
          q.vx += (tx - q.x) * k;
          q.vy += (ty - q.y) * k;
        }
        if (calm) {
          const mx = q.x - mouse.x;
          const my = q.y - mouse.y;
          const md = Math.hypot(mx, my);
          if (md < 110 && md > 0) {
            const f = ((110 - md) / 110) * 3.5;
            q.vx += (mx / md) * f;
            q.vy += (my / md) * f;
          }
        }
        q.vx *= 0.84;
        q.vy *= 0.84;
        q.x += q.vx;
        q.y += q.vy;
      }

      if (toCore && core) {
        const breathe = 0.5 + 0.5 * Math.sin(t * 1.4);
        const appear = still ? 1 : Math.min(1, Math.max(0, (t - T_FLY) / 1.1));
        const g = ctx.createRadialGradient(core.x, core.y, 0, core.x, core.y, core.r * 1.9);
        g.addColorStop(0, "rgba(255,245,232," + (0.3 + 0.12 * breathe) * appear + ")");
        g.addColorStop(1, "rgba(255,245,232,0)");
        ctx.fillStyle = g;
        ctx.fillRect(core.x - core.r * 1.9, core.y - core.r * 1.9, core.r * 3.8, core.r * 3.8);

        ctx.save();
        ctx.globalAlpha = alpha * appear;
        const disc = ctx.createRadialGradient(core.x - core.r * 0.3, core.y - core.r * 0.35, 0, core.x, core.y, core.r);
        disc.addColorStop(0, "rgba(70,68,70,.82)");
        disc.addColorStop(1, "rgba(24,23,23,.92)");
        ctx.fillStyle = disc;
        ctx.beginPath();
        ctx.arc(core.x, core.y, core.r, 0, 6.28);
        ctx.fill();
        ctx.strokeStyle = "rgba(246,243,238,.6)";
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.strokeStyle = "rgba(246,243,238,.3)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(core.x, core.y, core.r * 1.28, 0, 6.28);
        ctx.stroke();
        ctx.setLineDash([3, 8]);
        ctx.lineDashOffset = -t * 12;
        ctx.strokeStyle = "rgba(246,243,238,.55)";
        ctx.beginPath();
        ctx.arc(core.x, core.y, core.r * 1.12, 0, 6.28);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      if (!sph) {
        ctx.fillStyle = "rgba(20,12,6,.35)";
        for (const q of parts) ctx.fillRect(q.x + 0.7, q.y + 1, dotSize, dotSize);
        ctx.fillStyle = "rgba(255,255,255,.96)";
        for (const q of parts) ctx.fillRect(q.x, q.y, dotSize, dotSize);
      } else {
        for (const q of parts) {
          const a = 0.35 + (0.65 * (q.z + 1)) / 2;
          const s = 1.2 + (q.z + 1) * 0.7;
          ctx.fillStyle = "rgba(255,240,225," + a + ")";
          ctx.fillRect(q.x, q.y, s, s);
        }
      }

      if (veil > 0.02) {
        ctx.globalAlpha = veil * alpha;
        ctx.fillStyle = "#cdb9a2";
        ctx.font = "12px ui-monospace, Menlo, monospace";
        ctx.textAlign = "center";
        ctx.fillText(Math.floor(t * 2) % 2 ? "ARK KI · INITIALISIERE" : "ARK KI · INITIALISIERE ▮", cx, H - 48);
        ctx.globalAlpha = alpha;
      }

      if (toCore && core && !still) {
        const r = ((t - T_FLY) * 0.4) % 1;
        ctx.strokeStyle = "rgba(255,255,255," + 0.5 * (1 - r) + ")";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(core.x, core.y, core.r + r * core.r * 0.9, 0, 6.28);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseleave", onLeave);
      cv.removeEventListener("click", onClick);
    };
  }, [host]);

  if (!host) return null;
  return createPortal(<canvas ref={ref} className={styles.ark} aria-hidden="true" />, host);
}
