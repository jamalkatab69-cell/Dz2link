import { hash } from '../core/math';

function frond(c: CanvasRenderingContext2D, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, w: number, m: number): void {
  const up: number[] = [], dn: number[] = [];
  for (let i = 0; i <= m; i++) {
    const u = i / m, iu = 1 - u;
    const px = iu * iu * x0 + 2 * iu * u * cx + u * u * x1;
    const py = iu * iu * y0 + 2 * iu * u * cy + u * u * y1;
    const dx = 2 * iu * (cx - x0) + 2 * u * (x1 - cx), dy = 2 * iu * (cy - y0) + 2 * u * (y1 - cy);
    const l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
    const pw = w * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.04)), 0.7);
    const tA = (i & 1) ? 1 : 0.5, tB = (i & 1) ? 0.5 : 1;
    up.push(px + nx * pw * tA, py + ny * pw * tA);
    dn.push(px - nx * pw * tB, py - ny * pw * tB);
  }
  c.beginPath();
  c.moveTo(up[0], up[1]);
  for (let i = 2; i < up.length; i += 2) c.lineTo(up[i], up[i + 1]);
  for (let i = dn.length - 2; i >= 0; i -= 2) c.lineTo(dn[i], dn[i + 1]);
  c.closePath();
  c.fill();
}

/** نخلة سيلويت (جذع مائل + سعف مسنَّن) تتمايل مع الريح. */
export function drawPalm(c: CanvasRenderingContext2D, x: number, y: number, h: number, seed: number, t: number, col: string, detail: boolean): void {
  const sw = Math.sin(t * 0.9 + seed * 3.1);
  const bend = (hash(seed * 1.7) - 0.5) * 0.5;
  const tx = x + bend * h + sw * h * 0.015, ty = y - h;
  const cx = x + bend * h * 0.15, cy = y - h * 0.55;
  c.fillStyle = col;

  const n = detail ? 8 : 5, Lp: number[] = [], Rp: number[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, iu = 1 - u;
    const px = iu * iu * x + 2 * iu * u * cx + u * u * tx, py = iu * iu * y + 2 * iu * u * cy + u * u * ty;
    const dx = 2 * iu * (cx - x) + 2 * u * (tx - cx), dy = 2 * iu * (cy - y) + 2 * u * (ty - cy);
    const l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, w = h * (0.045 - 0.022 * u);
    Lp.push(px + nx * w, py + ny * w);
    Rp.push(px - nx * w, py - ny * w);
  }
  c.beginPath();
  c.moveTo(Lp[0], Lp[1]);
  for (let i = 2; i < Lp.length; i += 2) c.lineTo(Lp[i], Lp[i + 1]);
  for (let i = Rp.length - 2; i >= 0; i -= 2) c.lineTo(Rp[i], Rp[i + 1]);
  c.closePath();
  c.fill();

  const fr = detail ? 9 : 7, m = detail ? 9 : 6;
  for (let i = 0; i < fr; i++) {
    const a = -Math.PI * (0.04 + 0.92 * i / (fr - 1)) + (hash(seed * 9.1 + i * 3.3) - 0.5) * 0.25 + sw * 0.04;
    const len = h * (0.30 + 0.14 * hash(seed * 5.5 + i * 1.9));
    const dx = Math.cos(a), dy = Math.sin(a);
    const droop = len * 0.5 * (0.35 + 0.65 * Math.abs(dx));
    const ex = tx + dx * len, ey = ty + dy * len * 0.8 + droop;
    const mx = tx + dx * len * 0.55, my = ty + dy * len * 0.44 - len * 0.12;
    frond(c, tx, ty, mx, my, ex, ey, len * 0.13, m);
  }
}
