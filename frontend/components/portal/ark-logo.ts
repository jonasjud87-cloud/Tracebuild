export const LOGO_S = 190;
export const LOGO_STEP = 2;
export const LOGO_H = 0.95;

const MASK = "/landing/logo-mask.svg";
const MASK_RATIO = 612 / 934;

export type LogoPoint = { lx: number; ly: number; sz: number };

let cache: Promise<LogoPoint[]> | null = null;

export function loadLogoPoints(): Promise<LogoPoint[]> {
  if (cache) return cache;
  cache = new Promise<LogoPoint[]>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const o = document.createElement("canvas");
      o.width = LOGO_S;
      o.height = LOGO_S;
      const c = o.getContext("2d");
      if (!c) return resolve([]);
      const ih = LOGO_S * LOGO_H;
      const iw = ih * MASK_RATIO;
      c.drawImage(img, (LOGO_S - iw) / 2, (LOGO_S - ih) / 2, iw, ih);
      const d = c.getImageData(0, 0, LOGO_S, LOGO_S).data;
      const pts: LogoPoint[] = [];
      for (let y = 0; y < LOGO_S; y += LOGO_STEP) {
        for (let x = 0; x < LOGO_S; x += LOGO_STEP) {
          if (d[(y * LOGO_S + x) * 4 + 3] > 128) {
            pts.push({
              lx: x - LOGO_S / 2 + (Math.random() - 0.5) * LOGO_STEP * 1.7,
              ly: y - LOGO_S / 2 + (Math.random() - 0.5) * LOGO_STEP * 1.7,
              sz: 0.7 + Math.random() * 0.8,
            });
          }
        }
      }
      resolve(pts);
    };
    img.onerror = () => resolve([]);
    img.src = MASK;
  });
  return cache;
}

export function drawDisc(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, h: number, dash: number) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 1.9);
  g.addColorStop(0, "rgba(255,245,232," + (0.3 + 0.2 * h) + ")");
  g.addColorStop(1, "rgba(255,245,232,0)");
  ctx.fillStyle = g;
  ctx.fillRect(x - r * 1.9, y - r * 1.9, r * 3.8, r * 3.8);

  const rd = r * (1 + 0.035 * h);
  const disc = ctx.createRadialGradient(x - rd * 0.3, y - rd * 0.35, 0, x, y, rd);
  disc.addColorStop(0, "rgba(" + (70 + 18 * h) + "," + (68 + 18 * h) + "," + (70 + 18 * h) + ",.82)");
  disc.addColorStop(1, "rgba(24,23,23,.92)");
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(x, y, rd, 0, 6.28);
  ctx.fill();
  ctx.strokeStyle = "rgba(246,243,238," + (0.6 + 0.35 * h) + ")";
  ctx.lineWidth = 1.6 + 0.8 * h;
  ctx.stroke();

  ctx.strokeStyle = "rgba(246,243,238," + (0.3 + 0.3 * h) + ")";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x, y, r * (1.28 + 0.04 * h), 0, 6.28);
  ctx.stroke();

  ctx.save();
  ctx.setLineDash([3, 8]);
  ctx.lineDashOffset = -dash;
  ctx.strokeStyle = "rgba(246,243,238," + (0.55 + 0.35 * h) + ")";
  ctx.beginPath();
  ctx.arc(x, y, r * 1.12, 0, 6.28);
  ctx.stroke();
  ctx.restore();
}
