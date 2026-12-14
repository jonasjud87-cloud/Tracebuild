"use client";
import { useEffect, useRef } from "react";
import styles from "@/components/site/foto.module.css";

/* Schriftlogo zerfaellt in Partikel, diese bilden das grosse Bildzeichen mit Schrift darunter, und zurueck. */

// Flaechen des Bildzeichens (Koordinaten aus dem Designvorschlag) mit eigener Helligkeit
const FACES = [
  { pts: [[601, 209], [681, 150], [681, 308], [601, 362]], light: 1.0 },
  { pts: [[601, 380], [681, 327], [681, 380]], light: 0.8 },
  { pts: [[696, 189], [752, 230], [752, 380], [696, 380]], light: 0.62 },
];
const COUNT = 18000;
// Sekunden: Schrift halten, umformen, Zeichen halten, zurueck
const WORD = 2.6, BUILD = 2.8, HOLD = 3.8, RELEASE = 2.8;

const VERT = `
precision highp float;
attribute vec2 word;   // Punkt im Schriftlogo, in Anteilen seiner Breite
attribute vec4 logo;   // x, y, z, Helligkeit
attribute vec2 seed;
uniform vec2 res;
uniform float t, morph, solid, wide, dpr, sweep;
varying float vAlpha, vWhite;
void main() {
  float m = min(res.x, res.y);
  vec3 a = vec3(word * wide, 0.);
  float H = m * .52;
  vec3 b = vec3(logo.x * H, logo.y * H - m * .07, logo.z * H);
  float yaw = sin(t * .55) * .28;
  b.xz = mat2(cos(yaw), sin(yaw), -sin(yaw), cos(yaw)) * b.xz;
  float k = smoothstep(seed.x * .45, seed.x * .45 + .55, morph);
  vec3 p = mix(a, b, k);
  float fly = sin(k * 3.14159);
  float swirl = fly * (.7 + seed.y * .8);
  p.xy = mat2(cos(swirl), sin(swirl), -sin(swirl), cos(swirl)) * p.xy;
  p.xy += fly * (seed - .5) * m * .25;
  p.z += fly * (seed.x - .5) * m * .5;
  float f = m * 1.8;
  float persp = f / max(f - p.z, f * .3);
  vec2 s = p.xy * persp;
  gl_Position = vec4(s.x / (res.x * .5), -s.y / (res.y * .5), 0., 1.);
  float band = exp(-pow((logo.x + logo.y * .55 - sweep) * 5.5, 2.)) * k;
  gl_PointSize = (1.5 + seed.y * 1.2 + k * .5 + band * 1.3) * persp * dpr;
  float twinkle = .8 + .2 * sin(t * (1. + seed.y * 3.) + seed.x * 60.);
  vAlpha = (mix(.55, .22 + logo.w * .4, k) * twinkle + band * 1.4) * (1. - solid);
  vWhite = mix(1., clamp(logo.w * .2 + band * 1.5, 0., 1.), k);
}`;

const FRAG = `
precision mediump float;
varying float vAlpha, vWhite;
void main() {
  float a = smoothstep(.5, .12, length(gl_PointCoord - .5)) * vAlpha;
  gl_FragColor = vec4(mix(vec3(.80, .765, .702), vec3(1.), vWhite) * a, a);
}`;

// Punkte aus den deckenden Pixeln des Schriftlogos und auf den Flaechen des Zeichens
function buildData(img: HTMLImageElement) {
  const c = document.createElement("canvas");
  const w = (c.width = img.naturalWidth), h = (c.height = img.naturalHeight);
  const ctx = c.getContext("2d")!;
  ctx.drawImage(img, 0, 0);
  const px = ctx.getImageData(0, 0, w, h).data;
  const ink: number[] = [];
  for (let i = 0; i < w * h; i++) if (px[i * 4 + 3] > 128) ink.push(i);

  const tris = FACES.flatMap((f) =>
    f.pts.slice(2).map((p, i) => ({ a: f.pts[0], b: f.pts[i + 1], c: p, light: f.light })),
  );
  const areas = tris.map((t) => Math.abs((t.b[0] - t.a[0]) * (t.c[1] - t.a[1]) - (t.c[0] - t.a[0]) * (t.b[1] - t.a[1])));
  const sum = areas.reduce((s, v) => s + v, 0);

  const data = new Float32Array(COUNT * 8);
  for (let i = 0; i < COUNT; i++) {
    const n = ink[(Math.random() * ink.length) | 0];
    const wx = ((n % w) + Math.random()) / w - 0.5;
    const wy = (Math.floor(n / w) + Math.random() - h / 2) / w;
    let r = Math.random() * sum, j = 0;
    while (j < tris.length - 1 && (r -= areas[j]) > 0) j++;
    const t = tris[j];
    let u = Math.random(), v = Math.random();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const x = (t.a[0] + (t.b[0] - t.a[0]) * u + (t.c[0] - t.a[0]) * v - 676.5) / 230;
    const y = (t.a[1] + (t.b[1] - t.a[1]) * u + (t.c[1] - t.a[1]) * v - 265) / 230;
    const z = 0.07 - Math.random() * Math.random() * 0.14;
    data.set([wx, wy, x, y, z, t.light * (0.55 + 0.45 * (0.5 - y)), Math.random(), Math.random()], i * 8);
  }
  return data;
}

export default function FootLogo() {
  const host = useRef<HTMLDivElement>(null);
  const ref = useRef<HTMLCanvasElement>(null);
  const word = useRef<HTMLImageElement>(null);
  const name = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const img = word.current!;
    const gl = canvas.getContext("webgl", { premultipliedAlpha: true });
    // ohne WebGL oder bei reduzierter Bewegung bleibt das Schriftlogo stehen
    if (!gl || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let frame = 0, start = -1, visible = false, alive = true;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting), { threshold: 0.35 });
    io.observe(host.current!);

    img.decode().then(() => {
      if (!alive) return;
      const prog = gl.createProgram()!;
      ([[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const).forEach(([type, src]) => {
        const s = gl.createShader(type)!;
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
        gl.attachShader(prog, s);
      });
      gl.linkProgram(prog);
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, buildData(img), gl.STATIC_DRAW);
      ([["word", 2, 0], ["logo", 4, 8], ["seed", 2, 24]] as const).forEach(([attr, size, offset]) => {
        const loc = gl.getAttribLocation(prog, attr);
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 32, offset);
      });
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      const u = (n: string) => gl.getUniformLocation(prog, n);
      const uRes = u("res"), uT = u("t"), uMorph = u("morph"),
        uSolid = u("solid"), uWide = u("wide"), uDpr = u("dpr"), uSweep = u("sweep");
      const smooth = (v: number) => { const c = Math.min(Math.max(v, 0), 1); return c * c * (3 - 2 * c); };

      const draw = (ms: number) => {
        if (!name.current) return; // Seite schon verlassen
        frame = requestAnimationFrame(draw);
        if (!visible) { start = -1; return; } // unsichtbar: Ablauf beginnt neu
        if (start < 0) start = ms;
        const t = (ms - start) / 1000;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = canvas.clientWidth, h = canvas.clientHeight;
        if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
          canvas.width = Math.round(w * dpr);
          canvas.height = Math.round(h * dpr);
          gl.viewport(0, 0, canvas.width, canvas.height);
        }
        const c = t % (WORD + BUILD + HOLD + RELEASE);
        const morph = smooth((c - WORD) / BUILD) * (1 - smooth((c - WORD - BUILD - HOLD) / RELEASE));
        // scharfes Schriftlogo blendet in die Partikel ueber und am Ende zurueck
        const solid = c < WORD
          ? 1 - smooth((c - WORD + 0.7) / 0.7)
          : smooth((c - (WORD + BUILD + HOLD + RELEASE - 0.7)) / 0.7);
        img.style.opacity = String(solid);
        name.current!.style.opacity = String(smooth((morph - 0.75) * 4));
        gl.uniform2f(uRes, w, h);
        gl.uniform1f(uT, t);
        gl.uniform1f(uMorph, morph);
        gl.uniform1f(uSolid, solid);
        gl.uniform1f(uWide, img.clientWidth);
        gl.uniform1f(uDpr, dpr);
        gl.uniform1f(uSweep, -0.9 + ((c - WORD - BUILD) / (HOLD * 0.6)) * 1.8);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawArrays(gl.POINTS, 0, COUNT);
      };
      frame = requestAnimationFrame(draw);
    });

    return () => {
      alive = false;
      cancelAnimationFrame(frame);
      io.disconnect();
      };
  }, []);

  return (
    <div ref={host} className={styles.mark}>
      <canvas ref={ref} aria-hidden="true" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={word} src="/landing/site/logo-white.png" alt="Tracebuild" />
      <p ref={name} aria-hidden="true">TRACEBUILD</p>
    </div>
  );
}
