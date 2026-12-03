import { hash, lerp, TAU } from '../core/math';
import type { View } from '../core/types';
import type { LevelDef } from '../levels/types';
import { drawPalm } from './palm';
import { drawProp, Props } from './props';
import { Terrain } from './terrain';

export interface Coin { x: number; lift: number; taken: boolean }

/** عالم المرحلة الحالية: التضاريس، المخابئ، العملات، الراية، والرسم. */
export class World {
  level!: LevelDef;
  readonly props = new Props();
  coins: Coin[] = [];

  load(level: LevelDef): void {
    this.level = level;
    Terrain.configure(level.terrain);
    this.props.configure(level.props, level.id);
    this.coins = [];
    for (let i = 0; i < level.coins.count; i++) {
      this.coins.push({ x: level.coins.start + i * level.coins.step, lift: 60 + (i % 3) * 45, taken: false });
    }
  }

  /** يجمع العملات القريبة من نقطة (px,py) ويعيد عددها. */
  collect(px: number, py: number): number {
    let n = 0;
    for (const c of this.coins) {
      if (c.taken) continue;
      if (Math.abs(c.x - px) < 50 && Math.abs(Terrain.y(c.x) - c.lift - py) < 90) { c.taken = true; n++; }
    }
    return n;
  }

  /** الخلفية داخل العالم: نخيل أمامي، أرض، صخور، عشب، راية، عملات. */
  drawBack(c: CanvasRenderingContext2D, v: View): void {
    const { W, s, cam, time, viewH } = v;
    const x0 = cam.x - W / 2 / s - 60, x1 = cam.x + W / 2 / s + 60, yb = cam.y + viewH + 60;

    const gap = 640;
    for (let i = Math.floor((x0 - 200) / gap); i <= Math.floor((x1 + 200) / gap); i++) {
      if (hash(i * 3.17 + 91) < 0.45) continue;
      const px = (i + hash(i * 5.1 + 3) * 0.7) * gap, h = lerp(190, 300, hash(i * 2.3 + 8));
      drawPalm(c, px, Terrain.y(px) + 8, h, i * 1.7 + 0.5, time, '#0e1014', true);
    }

    const g = c.createLinearGradient(0, cam.y + viewH * 0.55, 0, cam.y + viewH);
    g.addColorStop(0, '#171a20'); g.addColorStop(1, '#0b0d11');
    c.beginPath(); c.moveTo(x0, yb);
    for (let x = x0; x <= x1; x += 10) c.lineTo(x, Terrain.y(x));
    c.lineTo(x1, yb); c.closePath();
    c.fillStyle = g; c.fill();
    c.beginPath();
    for (let x = x0; x <= x1; x += 10) { if (x === x0) c.moveTo(x, Terrain.y(x)); else c.lineTo(x, Terrain.y(x)); }
    c.lineWidth = 2.6; c.lineJoin = 'round'; c.strokeStyle = 'rgba(255,140,60,.5)'; c.stroke();

    c.fillStyle = '#1b1f26';
    for (let i = Math.floor(x0 / 260); i <= Math.floor(x1 / 260); i++) {
      if (hash(i * 4.7 + 2) < 0.7) continue;
      const rx = (i + hash(i * 1.9) * 0.8) * 260, r = 10 + hash(i * 8.1) * 16;
      c.beginPath(); c.ellipse(rx, Terrain.y(rx) + 2, r * 1.3, r, 0, Math.PI, 0); c.fill();
    }
    c.fillStyle = '#15181d';
    this.grass(c, x0, x1, 34, 0.5, 18, 1, time);

    this.drawGoal(c, time);
    this.drawCoins(c, x0, x1, time);
  }

  /** أمام الشخصية: المخابئ ثم العشب الأمامي. */
  drawFront(c: CanvasRenderingContext2D, v: View): void {
    const { W, s, cam, time } = v;
    const x0 = cam.x - W / 2 / s - 60, x1 = cam.x + W / 2 / s + 60;
    for (const o of this.props.range(x0 - 120, x1 + 120)) drawProp(c, o);
    c.fillStyle = '#0b0d11';
    this.grass(c, x0, x1, 61, 0.55, 15, 3, time);
  }

  private grass(c: CanvasRenderingContext2D, x0: number, x1: number, cell: number, prob: number, maxH: number, seedOff: number, t: number): void {
    for (let i = Math.floor(x0 / cell); i <= Math.floor(x1 / cell); i++) {
      if (hash(i * 6.1 + seedOff) < 1 - prob) continue;
      const gx = (i + hash(i * 2.2 + seedOff) * 0.8) * cell, gy = Terrain.y(gx) + 2;
      for (let b = 0; b < 3; b++) {
        const h = 6 + hash(i * 3.3 + b + seedOff) * (maxH - 6), bx = gx + b * 4 - 4, sw = Math.sin(t * 1.6 + gx * 0.05 + b) * 3;
        c.beginPath(); c.moveTo(bx - 2.5, gy); c.lineTo(bx + sw + (b - 1) * 2, gy - h); c.lineTo(bx + 2.5, gy); c.closePath(); c.fill();
      }
    }
  }

  private drawCoins(c: CanvasRenderingContext2D, x0: number, x1: number, t: number): void {
    for (let i = 0; i < this.coins.length; i++) {
      const k = this.coins[i];
      if (k.taken || k.x < x0 || k.x > x1) continue;
      const y = Terrain.y(k.x) - k.lift + Math.sin(t * 3 + i) * 4;
      const sx = Math.max(0.15, Math.abs(Math.cos(t * 3 + i * 0.7)));
      const g = c.createRadialGradient(k.x, y, 2, k.x, y, 26);
      g.addColorStop(0, 'rgba(247,181,0,.45)'); g.addColorStop(1, 'rgba(247,181,0,0)');
      c.fillStyle = g; c.beginPath(); c.arc(k.x, y, 26, 0, TAU); c.fill();
      c.fillStyle = '#f7b500'; c.beginPath(); c.ellipse(k.x, y, 11 * sx, 11, 0, 0, TAU); c.fill();
      c.fillStyle = '#ffe08a'; c.beginPath(); c.ellipse(k.x - 2 * sx, y - 2, 4 * sx, 5, 0, 0, TAU); c.fill();
    }
  }

  private drawGoal(c: CanvasRenderingContext2D, t: number): void {
    const x = this.level.goalX, gy = Terrain.y(x);
    const g = c.createRadialGradient(x, gy - 110, 10, x, gy - 110, 190);
    g.addColorStop(0, 'rgba(247,181,0,.30)'); g.addColorStop(1, 'rgba(247,181,0,0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, gy - 110, 190, 0, TAU); c.fill();
    c.fillStyle = '#0e1014'; c.fillRect(x - 3, gy - 200, 6, 206);
    c.fillStyle = '#f7b500';
    c.beginPath(); c.moveTo(x + 3, gy - 198);
    for (let k = 0; k <= 7; k++) c.lineTo(x + 3 + k * 8, gy - 198 + Math.sin(t * 4 + k * 0.7) * 3);
    for (let k = 7; k >= 0; k--) c.lineTo(x + 3 + k * 8, gy - 160 + Math.sin(t * 4 + k * 0.7) * 3);
    c.closePath(); c.fill();
  }
}
