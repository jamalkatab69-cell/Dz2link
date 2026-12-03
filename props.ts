import { hash, lerp } from '../core/math';
import { Terrain } from './terrain';

export type PropType = 'crate' | 'table' | 'stack';
export interface Prop { type: PropType; x: number; w: number; h: number }

/**
 * مخابئ تُولَّد إجرائيًا على التضاريس:
 *  crate: صندوق (يخفي الجالس) · table: طاولة بمفرش (يخفي الجالس تحتها)
 *  stack: صناديق مرصوصة (تخفي حتى الواقف)
 */
export class Props {
  private gap = 430;
  private density = 0.8;
  private seed = 0;
  private cache = new Map<number, Prop | null>();

  configure(p: { gap: number; density: number }, levelId: number): void {
    this.gap = p.gap; this.density = p.density; this.seed = levelId * 13.7;
    this.cache.clear();
  }

  private cell(i: number): Prop | null {
    if (this.cache.has(i)) return this.cache.get(i) ?? null;
    let o: Prop | null = null;
    const r = i === 0 ? 0 : hash(i * 9.13 + 4.2 + this.seed);          // الخلية 0 دائمًا فيها مخبأ للتعلّم
    if (r < this.density) {
      const t = i === 0 ? 0.2 : hash(i * 5.77 + this.seed + 1.3);
      const type: PropType = t < 0.45 ? 'crate' : t < 0.75 ? 'table' : 'stack';
      const w = type === 'table' ? 170 : type === 'stack' ? 104 : 96;
      const h = type === 'table' ? 122 : type === 'stack' ? 214 : 112;
      for (let k = 0; k < 8; k++) {
        const x = (i + 0.12 + hash(i * 3.1 + k + this.seed) * 0.76) * this.gap;
        if (Math.abs(Terrain.slope(x - w / 2)) < 0.26 && Math.abs(Terrain.slope(x + w / 2)) < 0.26 && Math.abs(Terrain.slope(x)) < 0.26) {
          o = { type, x, w, h };
          break;
        }
      }
    }
    this.cache.set(i, o);
    return o;
  }

  range(x0: number, x1: number): Prop[] {
    const out: Prop[] = [];
    for (let i = Math.floor(x0 / this.gap); i <= Math.floor(x1 / this.gap); i++) {
      const o = this.cell(i);
      if (o) out.push(o);
    }
    return out;
  }

  /** هل يخفي مخبأ ما شخصًا بارتفاع ph عند الموضع x؟ */
  hideAt(x: number, ph: number): Prop | null {
    const i = Math.floor(x / this.gap);
    for (let k = i - 1; k <= i + 1; k++) {
      const o = this.cell(k);
      if (o && Math.abs(x - o.x) < o.w / 2 - 8 && ph < o.h - 4) return o;
    }
    return null;
  }
}

/* ---------------- رسم المخابئ ---------------- */
function drawBox(c: CanvasRenderingContext2D, cx: number, w: number, h: number, bottom: number): void {
  const x = cx - w / 2, y = bottom - h;
  c.fillStyle = '#2a1f24'; c.fillRect(x, y, w, h);
  c.fillStyle = '#1a1316';
  for (let k = 1; k < 4; k++) c.fillRect(x, y + h * k / 4 - 1.5, w, 3);
  c.strokeStyle = '#40302f'; c.lineWidth = 6; c.strokeRect(x + 3, y + 3, w - 6, h - 6);
  c.lineWidth = 5; c.beginPath();
  c.moveTo(x + 6, y + 6); c.lineTo(x + w - 6, y + h - 6);
  c.moveTo(x + w - 6, y + 6); c.lineTo(x + 6, y + h - 6);
  c.stroke();
  c.strokeStyle = 'rgba(255,150,60,.6)'; c.lineWidth = 2.5;
  c.beginPath(); c.moveTo(x, y + 1); c.lineTo(x + w, y + 1); c.stroke();
}

function drawTable(c: CanvasRenderingContext2D, w: number, h: number): void {
  const x0 = -w / 2 + 8, x1 = w / 2 - 8, top = -h + 14, n = 6, hem = w - 4, sw = hem / n;
  c.fillStyle = '#3a2230';
  c.beginPath(); c.moveTo(x0, top); c.lineTo(x1, top); c.lineTo(x1 + 6, 0);
  for (let k = 0; k < n; k++) c.quadraticCurveTo(x1 + 6 - sw * (k + 0.5), 9, x1 + 6 - sw * (k + 1), 0);
  c.lineTo(x0, top); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = 3; c.beginPath();
  for (let k = 1; k < n; k++) { c.moveTo(lerp(x1, x0, k / n), top); c.lineTo(x1 + 6 - sw * k, 0); }
  c.stroke();
  c.fillStyle = '#4a3036'; c.fillRect(-w / 2, -h, w, 14);
  c.fillStyle = '#241a1e'; c.fillRect(w / 2 - 42, -h - 24, 12, 24); c.fillRect(w / 2 - 39, -h - 32, 6, 9);
  c.strokeStyle = 'rgba(255,150,60,.6)'; c.lineWidth = 2.5;
  c.beginPath(); c.moveTo(-w / 2, -h + 1); c.lineTo(w / 2, -h + 1); c.stroke();
}

export function drawProp(c: CanvasRenderingContext2D, o: Prop): void {
  c.save();
  c.translate(o.x, Terrain.y(o.x) + 5);
  c.rotate(Math.atan(Terrain.slope(o.x)));
  if (o.type === 'table') drawTable(c, o.w, o.h);
  else if (o.type === 'stack') { drawBox(c, 0, o.w, o.h / 2, 0); drawBox(c, 4, o.w - 6, o.h / 2, -o.h / 2); }
  else drawBox(c, 0, o.w, o.h, 0);
  c.restore();
}
