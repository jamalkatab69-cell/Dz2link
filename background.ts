import { CFG } from '../config';
import { hash, lerp, mod, ridged, smoothFbm, TAU } from '../core/math';
import type { View } from '../core/types';
import { drawPalm } from './palm';

interface PalmCfg { gap: number; h0: number; h1: number; d: boolean }
interface Layer { par: number; base: number; amp: number; freq: number; color: string; rid: boolean; seed: number; palms?: PalmCfg }
interface Cloud { x: number; y: number; w: number; h: number; col: string; a: number }

/** سماء الغروب + طبقات الجبال والنخيل (Parallax) + سُحب بضربات فرشاة. */
export class Background {
  private skyGrad: CanvasGradient | null = null;

  private layers: Layer[] = [
    { par: 0.10, base: 0.58, amp: 190, freq: 0.0016, color: '#7a2e3a', rid: true, seed: 1 },
    { par: 0.22, base: 0.64, amp: 150, freq: 0.0024, color: '#52273a', rid: true, seed: 2, palms: { gap: 760, h0: 90, h1: 130, d: false } },
    { par: 0.42, base: 0.71, amp: 120, freq: 0.0034, color: '#33202f', rid: false, seed: 3, palms: { gap: 430, h0: 110, h1: 170, d: false } },
    { par: 0.66, base: 0.79, amp: 90, freq: 0.0046, color: '#201b26', rid: false, seed: 4, palms: { gap: 310, h0: 140, h1: 220, d: true } }
  ];

  private clouds: Cloud[] = [
    { x: 0.08, y: 0.27, w: 360, h: 30, col: '#18434d', a: 0.95 },
    { x: 0.50, y: 0.35, w: 440, h: 36, col: '#f7b500', a: 0.95 },
    { x: 0.80, y: 0.30, w: 270, h: 22, col: '#f7b500', a: 0.85 },
    { x: 0.28, y: 0.44, w: 320, h: 24, col: '#f9c21f', a: 0.55 },
    { x: 0.68, y: 0.50, w: 400, h: 28, col: '#e8431f', a: 0.7 },
    { x: 0.15, y: 0.53, w: 300, h: 22, col: '#f2791a', a: 0.6 }
  ];

  /** يُستدعى عند تغيّر حجم الشاشة. */
  resize(c: CanvasRenderingContext2D, H: number): void {
    const sg = c.createLinearGradient(0, 0, 0, H);
    const stops: Array<[number, string]> = [[0, '#123a44'], [0.30, '#1e5560'], [0.38, '#2d6a66'], [0.43, '#f7b500'], [0.55, '#f6951a'], [0.68, '#ee5f1c'], [0.82, '#d7261f'], [1, '#8f1d22']];
    for (const [o, col] of stops) sg.addColorStop(o, col);
    this.skyGrad = sg;
  }

  private ridgeY(L: Layer, lx: number, H: number, s: number, shift: number): number {
    const n = L.rid ? ridged(lx * L.freq + L.seed * 31.7) : smoothFbm(lx * L.freq + L.seed * 31.7);
    return H * L.base - shift - L.amp * s * n;
  }

  private brush(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
    c.beginPath();
    c.moveTo(x, y + h * 0.5);
    c.quadraticCurveTo(x + w * 0.1, y, x + w * 0.35, y + h * 0.1);
    c.lineTo(x + w * 0.8, y + h * 0.2);
    c.quadraticCurveTo(x + w, y + h * 0.3, x + w, y + h * 0.6);
    c.quadraticCurveTo(x + w * 0.9, y + h, x + w * 0.6, y + h * 0.9);
    c.lineTo(x + w * 0.2, y + h * 0.85);
    c.quadraticCurveTo(x, y + h * 0.8, x, y + h * 0.5);
    c.closePath();
    c.fill();
  }

  draw(c: CanvasRenderingContext2D, v: View): void {
    const { W, H, s, cam, time } = v;
    if (this.skyGrad) { c.fillStyle = this.skyGrad; c.fillRect(0, 0, W, H); }

    // توهج الشمس + قرصها المنخفض
    const gx = W * 0.62 - cam.x * s * 0.02, gy = H * 0.6;
    const gl = c.createRadialGradient(gx, gy, 0, gx, gy, Math.max(W, H) * 0.55);
    gl.addColorStop(0, 'rgba(255,214,90,.55)');
    gl.addColorStop(0.4, 'rgba(255,140,30,.18)');
    gl.addColorStop(1, 'rgba(255,140,30,0)');
    c.fillStyle = gl; c.fillRect(0, 0, W, H);
    c.fillStyle = 'rgba(255,226,120,.85)';
    c.beginPath(); c.arc(gx, gy - H * 0.02, H * 0.075, 0, TAU); c.fill();

    // سُحب
    const T = W + 600, sc = Math.max(0.5, s * 0.9);
    for (const d of this.clouds) {
      const sx = mod(d.x * T - cam.x * s * 0.05 - time * 9, T) - 320;
      c.globalAlpha = d.a; c.fillStyle = d.col;
      this.brush(c, sx, H * d.y, d.w * sc, d.h * sc);
    }
    c.globalAlpha = 1;

    // جبال ونخيل
    const refCam = 400 - CFG.playerAnchorY * v.viewH;
    for (const L of this.layers) {
      const shift = (cam.y - refCam) * s * L.par * 0.6;
      const step = 8, off = cam.x * L.par;
      c.fillStyle = L.color;
      c.beginPath(); c.moveTo(-10, H + 10);
      for (let sx = -step; sx <= W + step; sx += step) c.lineTo(sx, this.ridgeY(L, off + (sx - W / 2) / s, H, s, shift));
      c.lineTo(W + 20, H + 10); c.closePath(); c.fill();

      const P = L.palms;
      if (P) {
        const lxMin = off - W / 2 / s - 120, lxMax = off + W / 2 / s + 120;
        for (let i = Math.floor(lxMin / P.gap); i <= Math.floor(lxMax / P.gap); i++) {
          if (hash(i * 7.3 + L.seed * 13) < 0.38) continue;
          const lx = (i + hash(i * 3.9 + L.seed) * 0.8) * P.gap;
          const hh = lerp(P.h0, P.h1, hash(i * 2.3 + L.seed * 5)) * s;
          const by = this.ridgeY(L, lx, H, s, shift) + 4;
          drawPalm(c, W / 2 + (lx - off) * s, by, hh, i * 1.31 + L.seed, time, L.color, P.d);
        }
      }
    }
  }
}
