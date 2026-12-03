import { clamp } from '../core/math';

/** ما يحتاجه اللاعب من الإدخال في كل خطوة فيزياء. */
export interface Control {
  x: number;              // -1..1 (اتجاه + شدة)
  run: boolean;
  jumpPressed: boolean;
  jumpHeld: boolean;
  sitPressed: boolean;
}

export interface DragState { id: number; sx: number; sy: number; x: number; y: number; value: number; run: boolean }

export const IDLE_CONTROL: Control = { x: 0, run: false, jumpPressed: false, jumpHeld: false, sitPressed: false };

/** يجمع كل مصادر الإدخال: لوحة مفاتيح + أزرار على الشاشة + سحب + لمس. */
export class Input {
  keys = new Set<string>();
  ui = { left: false, right: false, jump: false };
  runToggle = false;
  drag: DragState | null = null;
  target: number | null = null;       // x في العالم عند اللمس للمشي
  private jumpPressed = false;
  private sitPressed = false;
  private jumpHoldUntil = 0;

  pulseJump(hold = 0.25): void { this.jumpPressed = true; this.jumpHoldUntil = performance.now() + hold * 1000; }
  pulseSit(): void { this.sitPressed = true; }

  clearHeld(): void {
    this.keys.clear();
    this.ui.left = this.ui.right = this.ui.jump = false;
    this.drag = null;
  }

  poll(player: { x: number }): Control {
    const k = this.keys;
    const left = k.has('ArrowLeft') || k.has('KeyA') || this.ui.left;
    const right = k.has('ArrowRight') || k.has('KeyD') || this.ui.right;
    const shift = k.has('ShiftLeft') || k.has('ShiftRight');
    let x = 0, run = this.runToggle || shift;
    const kb = (right ? 1 : 0) - (left ? 1 : 0);
    if (kb) { x = kb; this.target = null; }
    else if (this.drag) { x = this.drag.value; run = run || this.drag.run; this.target = null; }
    else if (this.target !== null) {
      const d = this.target - player.x;
      if (Math.abs(d) < 12) this.target = null;
      else { x = Math.sign(d) * clamp(Math.abs(d) / 90, 0.35, 1); run = run || Math.abs(d) > 480; }
    }
    const jumpHeld = k.has('Space') || k.has('ArrowUp') || k.has('KeyW') || this.ui.jump || performance.now() < this.jumpHoldUntil;
    const out: Control = { x, run, jumpPressed: this.jumpPressed, jumpHeld, sitPressed: this.sitPressed };
    this.jumpPressed = false; this.sitPressed = false;
    return out;
  }
}

/** ما تحتاجه طبقة الربط من اللعبة (يفصل الإدخال عن منطق اللعبة). */
export interface InputHost {
  canvas: HTMLCanvasElement;
  input: Input;
  toLogical(cx: number, cy: number): { x: number; y: number };
  onTap(x: number, y: number): void;
  onFirstGesture(): void;
  isPlaying(): boolean;
  togglePause(): void;
  toggleMute(): void;
  toggleDebug(): void;
  resize(): void;
  tryLandscape(): void;
}

interface Gesture { sx: number; sy: number; x: number; y: number; t: number; mode: 'pending' | 'swipe' | 'drag'; jumped: boolean }

/** يربط أحداث المتصفح (مفاتيح، مؤشر، أزرار) بكائن Input. */
export function bindInput(host: InputHost): void {
  const inp = host.input, canvas = host.canvas;

  window.addEventListener('keydown', e => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    inp.keys.add(e.code); host.onFirstGesture();
    switch (e.code) {
      case 'Space': case 'ArrowUp': case 'KeyW': inp.pulseJump(0.05); break;
      case 'ArrowDown': case 'KeyS': case 'KeyC': inp.pulseSit(); break;
      case 'KeyP': case 'Escape': host.togglePause(); break;
      case 'KeyM': host.toggleMute(); break;
      case 'KeyH': host.toggleDebug(); break;
    }
  });
  window.addEventListener('keyup', e => inp.keys.delete(e.code));
  window.addEventListener('blur', () => inp.clearHeld());
  window.addEventListener('contextmenu', e => e.preventDefault());
  window.addEventListener('resize', () => host.resize());
  window.addEventListener('orientationchange', () => setTimeout(() => host.resize(), 150));
  window.addEventListener('pointerup', () => host.tryLandscape(), { once: true, capture: true });

  // سحب / لمس / سحب للأعلى والأسفل على الشاشة (يعمل بالماوس أيضًا)
  const gs = new Map<number, Gesture>();
  canvas.addEventListener('pointerdown', e => {
    e.preventDefault();
    try { canvas.setPointerCapture(e.pointerId); } catch { /* تجاهل */ }
    host.onFirstGesture();
    const q = host.toLogical(e.clientX, e.clientY);
    gs.set(e.pointerId, { sx: q.x, sy: q.y, x: q.x, y: q.y, t: performance.now(), mode: 'pending', jumped: false });
  });
  canvas.addEventListener('pointermove', e => {
    const g = gs.get(e.pointerId);
    if (!g || !host.isPlaying()) return;
    const q = host.toLogical(e.clientX, e.clientY);
    g.x = q.x; g.y = q.y;
    const dx = g.x - g.sx, dy = g.y - g.sy;
    if (g.mode === 'pending') {
      if (Math.abs(dy) > 70 && Math.abs(dy) > Math.abs(dx) * 1.2) { g.mode = 'swipe'; if (dy < 0) inp.pulseJump(); else inp.pulseSit(); }
      else if (Math.abs(dx) > 14) g.mode = 'drag';
    }
    if (g.mode === 'drag') {
      if (dy < -80 && !g.jumped) { g.jumped = true; inp.pulseJump(); }
      if (dy > -40) g.jumped = false;
      const a = (Math.abs(dx) - 14) / 80;
      inp.drag = { id: e.pointerId, sx: g.sx, sy: g.sy, x: g.x, y: g.y, value: Math.sign(dx) * Math.min(1, Math.max(0, a)), run: a > 1.25 };
    }
  });
  const finish = (e: PointerEvent, allowTap: boolean): void => {
    const g = gs.get(e.pointerId);
    if (!g) return;
    gs.delete(e.pointerId);
    if (inp.drag && inp.drag.id === e.pointerId) inp.drag = null;
    if (allowTap && host.isPlaying() && g.mode === 'pending' && performance.now() - g.t < 400) host.onTap(g.x, g.y);
  };
  canvas.addEventListener('pointerup', e => finish(e, true));
  canvas.addEventListener('pointercancel', e => finish(e, false));

  // أزرار على الشاشة
  document.querySelectorAll<HTMLElement>('[data-act]').forEach(el => {
    const act = el.dataset.act;
    el.addEventListener('pointerdown', e => {
      e.preventDefault();
      try { el.setPointerCapture(e.pointerId); } catch { /* تجاهل */ }
      el.classList.add('down'); host.onFirstGesture();
      if (act === 'left') inp.ui.left = true;
      else if (act === 'right') inp.ui.right = true;
      else if (act === 'jump') { inp.ui.jump = true; inp.pulseJump(0.05); }
      else if (act === 'sit') inp.pulseSit();
      else if (act === 'run') { inp.runToggle = !inp.runToggle; el.classList.toggle('on', inp.runToggle); }
    });
    const up = (): void => {
      el.classList.remove('down');
      if (act === 'left') inp.ui.left = false;
      else if (act === 'right') inp.ui.right = false;
      else if (act === 'jump') inp.ui.jump = false;
    };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => el.addEventListener(n, up));
  });
}
