import { CFG } from '../config';

/** التضاريس: دالة رياضية لا نهائية، تتغير وعورتها وإزاحتها حسب المرحلة. */
export const Terrain = {
  roughness: 1,
  phase: 0,

  configure(p: { roughness: number; phase: number }): void {
    this.roughness = p.roughness;
    this.phase = p.phase;
  },

  y(x: number): number {
    const r = this.roughness, ph = this.phase;
    return CFG.groundBase - r * (
      95 * Math.sin(x * 0.0016 + 1.0 + ph) +
      60 * Math.sin(x * 0.0041 + 2.0 + ph * 1.7) +
      160 * Math.sin(x * 0.0007 + 0.3 + ph * 0.6) +
      14 * Math.sin(x * 0.011 + 0.5 + ph * 2.3) +
      5 * Math.sin(x * 0.027)
    );
  },

  slope(x: number): number {
    return (this.y(x + 6) - this.y(x - 6)) / 12;
  }
};
