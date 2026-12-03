import { TAU } from '../core/math';

interface P { x: number; y: number; vx: number; vy: number; life: number; max: number; r: number }

/** غبار القدمين والهبوط. */
export class Particles {
  list: P[] = [];

  dust(x: number, y: number, n: number, spd: number, dirx: number): void {
    for (let i = 0; i < n; i++) {
      this.list.push({
        x: x + (Math.random() - 0.5) * 12, y: y - 2,
        vx: (Math.random() - 0.5) * spd - dirx * spd * 0.35, vy: -Math.random() * spd * 0.6,
        life: 0, max: 0.35 + Math.random() * 0.3, r: 2 + Math.random() * 3.5
      });
    }
  }

  update(dt: number): void {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.life += dt;
      if (p.life >= p.max) { this.list.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      const k = 1 - 3 * dt;
      p.vx *= k; p.vy *= k;
    }
  }

  draw(c: CanvasRenderingContext2D): void {
    for (const p of this.list) {
      const t = p.life / p.max;
      c.fillStyle = 'rgba(255,170,90,' + ((1 - t) * 0.5).toFixed(3) + ')';
      c.beginPath(); c.arc(p.x, p.y, p.r * (1 + t), 0, TAU); c.fill();
    }
  }
}
