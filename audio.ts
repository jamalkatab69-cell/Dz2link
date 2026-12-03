import type { EventBus } from './events';

/** أصوات مولَّدة برمجيًا (لا ملفات). تستمع للأحداث عبر attach(). */
export class Sfx {
  private ctx: AudioContext | null = null;
  private noise: AudioBuffer | null = null;
  muted = false;

  unlock(): void {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        const n = (this.ctx.sampleRate * 0.3) | 0;
        const b = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
        const d = b.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
        this.noise = b;
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
    } catch { /* الصوت اختياري */ }
  }

  tone(f0: number, f1: number, dur: number, vol: number, type: OscillatorType = 'sine', delay = 0): void {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.ctx.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }

  puff(dur: number, vol: number, freq: number): void {
    if (!this.ctx || this.muted || !this.noise) return;
    const t = this.ctx.currentTime;
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noise; f.type = 'lowpass'; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.ctx.destination);
    s.start(t); s.stop(t + Math.min(dur, 0.28) + 0.02);
  }

  /** يربط الأصوات بأحداث اللعبة. */
  attach(bus: EventBus): void {
    bus.on('jump', () => this.tone(260, 540, 0.14, 0.07, 'triangle'));
    bus.on('step', e => this.puff(0.06, e.run ? 0.05 : 0.03, 900));
    bus.on('land', e => { const v = Math.min(1, Math.max(0.2, e.impact / 1200)); this.tone(150, 50, 0.14, 0.08 * v); this.puff(0.12, 0.06 * v, 500); });
    bus.on('sit', () => this.puff(0.1, 0.03, 400));
    bus.on('coin', () => { this.tone(880, 1320, 0.1, 0.06, 'square'); this.tone(1320, 1760, 0.12, 0.05, 'square', 0.08); });
    bus.on('caught', () => { this.tone(520, 180, 0.35, 0.09, 'sawtooth'); this.tone(520, 180, 0.35, 0.07, 'sawtooth', 0.18); });
    bus.on('levelComplete', () => [523, 659, 784, 1046].forEach((f, i) => this.tone(f, f, 0.22, 0.07, 'triangle', i * 0.13)));
    bus.on('levelFailed', () => [392, 330, 262].forEach((f, i) => this.tone(f, f * 0.9, 0.3, 0.07, 'triangle', i * 0.2)));
  }
}
