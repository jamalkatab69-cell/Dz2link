export const TAU = Math.PI * 2;
export const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const damp = (a: number, b: number, rate: number, dt: number): number => a + (b - a) * (1 - Math.exp(-rate * dt));
export const approach = (v: number, t: number, d: number): number => (v < t ? Math.min(v + d, t) : Math.max(v - d, t));
export const mod = (a: number, n: number): number => ((a % n) + n) % n;

export const hash = (n: number): number => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
export const noise1 = (x: number): number => {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return lerp(hash(i), hash(i + 1), u);
};
/** ضوضاء «جبلية» حادة القمم */
export const ridged = (x: number): number => {
  let v = 0, a = 0.5, f = 1;
  for (let o = 0; o < 4; o++) { v += a * (1 - Math.abs(noise1(x * f + o * 17.3) * 2 - 1)); f *= 2; a *= 0.5; }
  return v / 0.9375;
};
export const smoothFbm = (x: number): number => {
  let v = 0, a = 0.5, f = 1;
  for (let o = 0; o < 3; o++) { v += a * noise1(x * f + o * 9.1); f *= 2; a *= 0.5; }
  return v / 0.875;
};
