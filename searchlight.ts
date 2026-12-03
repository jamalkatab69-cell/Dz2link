import { clamp, damp, lerp, TAU } from '../core/math';
import type { View } from '../core/types';
import type { LightDef } from '../levels/types';
import { Terrain } from '../world/terrain';
import type { Player } from './player';

/** طائرة مسيّرة بكشاف تمسح الأرض. من يقف في الضوء ولم يختبئ يمتلئ شريط كشفه. */
export class Searchlight {
  t: number;
  cx = 0; tx = 300; dx = 0; dy = 0;
  alert = 0;
  lit = false;
  private readonly R: number;

  constructor(private def: LightDef, private index: number) {
    this.R = def.radius;
    this.t = index * 2.3;
  }

  reset(px: number): void {
    this.alert = 0;
    this.cx = px + 700;
  }

  private inBeam(px: number, py: number): boolean {
    const gy = Terrain.y(this.tx), k = clamp((py - this.dy) / Math.max(1, gy - this.dy), 0, 1.3);
    return Math.abs(px - lerp(this.dx, this.tx, k)) < this.R * k;
  }

  /** graceOn = فترة أمان: يتحرك الكشاف لكن لا يرتفع الكشف. */
  update(dt: number, v: View, p: Player, graceOn: boolean): void {
    const d = this.def, i = this.index;
    this.t += dt;
    const follow = graceOn ? p.x + 900 : p.x + 120 * Math.sin(this.t * 0.17 + i * 2);
    this.cx = damp(this.cx, follow, 0.5, dt);
    this.tx = this.cx + d.sweep * Math.sin(this.t * d.speed) + d.sweep * 0.3 * Math.sin(this.t * d.speed * 2.4 + 1);
    this.dx = lerp(this.cx, this.tx, 0.35) + 160 * Math.sin(this.t * 0.45 + 2 + i);
    this.dy = v.cam.y + v.viewH * (0.09 + i * 0.035);
    this.lit = this.inBeam(p.x, p.y - (p.sit ? 40 : 70));
    if (this.lit && !p.hidden && !graceOn) this.alert += dt * d.alertRate;
    else this.alert = Math.max(0, this.alert - dt * 0.6);
  }

  draw(c: CanvasRenderingContext2D, time: number): void {
    const { dx, dy, tx, R } = this, gy = Terrain.y(tx);
    const lx = tx - R, rx = tx + R, ly = Terrain.y(lx), ry = Terrain.y(rx);
    const col = this.alert > 0.45 ? '255,120,90' : '255,240,200';
    const fl = 0.9 + 0.1 * Math.sin(time * 30);

    c.save();
    c.globalCompositeOperation = 'lighter';
    const g = c.createLinearGradient(dx, dy, tx, gy);
    g.addColorStop(0, 'rgba(' + col + ',' + (0.5 * fl).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(' + col + ',0.16)');
    c.fillStyle = g;
    c.beginPath(); c.moveTo(dx - 6, dy + 8); c.lineTo(dx + 6, dy + 8); c.lineTo(rx, ry); c.lineTo(lx, ly); c.closePath(); c.fill();
    c.translate(tx, gy); c.scale(1, 0.28);
    const rg = c.createRadialGradient(0, 0, 0, 0, 0, R);
    rg.addColorStop(0, 'rgba(' + col + ',.55)'); rg.addColorStop(1, 'rgba(' + col + ',0)');
    c.fillStyle = rg; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fill();
    c.restore();

    c.save();
    c.translate(dx, dy);
    c.fillStyle = '#0c0d11';
    c.beginPath(); c.ellipse(0, 0, 28, 9, 0, 0, TAU); c.fill();
    c.beginPath(); c.ellipse(0, -6, 14, 8, 0, Math.PI, 0); c.fill();
    c.fillRect(-3, -16, 6, 9);
    c.strokeStyle = '#0c0d11'; c.lineWidth = 3; c.lineCap = 'round';
    const pw = 30 * (0.6 + 0.4 * Math.abs(Math.sin(time * 40)));
    c.beginPath(); c.moveTo(-pw, -17); c.lineTo(pw, -17); c.stroke();
    c.beginPath(); c.moveTo(-20, 6); c.lineTo(-24, 14); c.moveTo(20, 6); c.lineTo(24, 14); c.stroke();
    const lg = c.createRadialGradient(0, 8, 0, 0, 8, 13);
    lg.addColorStop(0, 'rgba(255,250,225,1)'); lg.addColorStop(1, 'rgba(255,200,120,0)');
    c.fillStyle = lg; c.beginPath(); c.arc(0, 8, 13, 0, TAU); c.fill();
    if (Math.sin(time * 5 + this.index) > 0.2) { c.fillStyle = '#ff3b2e'; c.beginPath(); c.arc(-22, -3, 2.4, 0, TAU); c.fill(); }
    c.restore();
  }
}
