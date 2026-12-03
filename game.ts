import { CFG } from '../config';
import { clamp, lerp, mod, TAU } from './math';
import { Camera } from './camera';
import { Sfx } from './audio';
import { EventBus } from './events';
import { Save } from './storage';
import { Session } from './session';
import type { View } from './types';
import { Particles } from '../entities/particles';
import { Player } from '../entities/player';
import { bindInput, IDLE_CONTROL, Input } from '../input/input';
import type { InputHost } from '../input/input';
import { LEVELS } from '../levels';
import { Hud } from '../ui/hud';
import { Background } from '../world/background';
import { Terrain } from '../world/terrain';
import { World } from '../world/world';

type Mode = 'menu' | 'play' | 'ended';

const STATE_AR: Record<string, string> = { idle: 'واقف', walk: 'يمشي', run: 'يجري', jump: 'يقفز', fall: 'يسقط', sit: 'جالس', land: 'يهبط' };

interface Ember { x: number; y: number; v: number; ph: number; r: number }

/** الحلقة الرئيسية + ربط الأجزاء ببعضها (أحداث، مراحل، رسم). */
export class Game implements InputHost {
  readonly canvas = document.getElementById('game') as HTMLCanvasElement;
  readonly input = new Input();
  private ctx: CanvasRenderingContext2D;
  private bus = new EventBus();
  private sfx = new Sfx();
  private hud = new Hud();
  private particles = new Particles();
  private bg = new Background();
  private world = new World();
  private player: Player;
  private camera = new Camera();
  private session!: Session;
  private mode: Mode = 'menu';
  private levelIndex = 0;

  private W = 0; private H = 0; private s = 1; private dpr = 1; private viewH: number = CFG.viewH;
  private sw = innerWidth; private rotated = false;
  private time = 0; private paused = false; private debug = false; private fps = 60; private dbgT = 0;
  private vig: CanvasGradient | null = null;
  private embers: Ember[] = Array.from({ length: 44 }, () => ({ x: Math.random(), y: Math.random(), v: 8 + Math.random() * 22, ph: Math.random() * 6.28, r: 0.8 + Math.random() * 1.8 }));

  constructor() {
    this.ctx = this.canvas.getContext('2d', { alpha: false }) as CanvasRenderingContext2D;
    this.player = new Player(this.bus);
    this.wireEvents();
    this.wireTools();
    this.resize();
    bindInput(this);
    this.enterMenu();
  }

  /* ---------------- أحداث اللعبة ---------------- */
  private wireEvents(): void {
    this.sfx.attach(this.bus);
    this.bus.on('jump', e => this.particles.dust(e.x, e.y, 4, 100, e.dir));
    this.bus.on('land', e => { const big = e.impact > 520; this.particles.dust(e.x, e.y, big ? 8 : 4, big ? 170 : 90, 0); });
    this.bus.on('step', e => this.particles.dust(e.x, e.y, e.run ? 3 : 1, e.run ? 100 : 45, e.dir));
    this.bus.on('caught', e => {
      this.hud.flash();
      if (e.lives > 0) {
        this.camera.snap(this.player, this.viewH);      // الكاميرا تتبع الشخصية بعد الإرجاع
        this.input.target = null;
        this.hud.toast('انكشفت! عدت إلى آخر مخبأ');
      }
    });
    this.bus.on('levelComplete', e => {
      this.mode = 'ended';
      const lv = LEVELS[this.levelIndex];
      Save.record(lv.id, e.stars, e.coins, LEVELS.length);
      this.hud.showEnd({ win: true, stars: e.stars, coins: e.coins, totalCoins: e.totalCoins, time: e.time, hasNext: this.levelIndex + 1 < LEVELS.length }, this.endHandlers());
    });
    this.bus.on('levelFailed', e => {
      this.mode = 'ended';
      this.hud.showEnd({ win: false, stars: 0, coins: e.coins, totalCoins: this.session.totalCoins, time: this.session.time, hasNext: false }, this.endHandlers());
    });
  }

  private endHandlers() {
    return {
      next: () => this.startLevel(this.levelIndex + 1),
      retry: () => this.startLevel(this.levelIndex),
      menu: () => this.enterMenu()
    };
  }

  private wireTools(): void {
    this.hud.onTool('btnPause', () => this.togglePause());
    this.hud.onTool('btnSound', () => { this.sfx.unlock(); this.toggleMute(); });
    this.hud.onTool('btnDebug', () => this.toggleDebug());
    this.hud.onTool('btnFull', () => this.toggleFullscreen());
    this.hud.onTool('btnMenu', () => this.enterMenu());
  }

  /* ---------------- المراحل ---------------- */
  /** القائمة الرئيسية: مشهد المرحلة الأولى يعمل خلفها بدون كشف. */
  enterMenu(): void {
    this.paused = false; this.hud.setPaused(false); this.hud.hideEnd();
    this.world.load(LEVELS[0]);
    this.player.reset(0);
    this.session = new Session(LEVELS[0], this.bus, true, this.world.coins.length);
    this.camera.snap(this.player, this.viewH);
    this.mode = 'menu';
    this.hud.setControlsVisible(false); this.hud.setStatusVisible(false); this.hud.setAlert(0);
    this.hud.showMenu(LEVELS, Save.load(), i => this.startLevel(i));
  }

  startLevel(index: number): void {
    this.levelIndex = clamp(index, 0, LEVELS.length - 1);
    const lv = LEVELS[this.levelIndex];
    this.world.load(lv);
    this.player.reset(0);
    this.input.target = null; this.input.drag = null;
    this.session = new Session(lv, this.bus, false, this.world.coins.length);
    this.camera.snap(this.player, this.viewH);
    this.mode = 'play'; this.paused = false;
    this.hud.setPaused(false); this.hud.hideMenu(); this.hud.hideEnd();
    this.hud.setControlsVisible(true); this.hud.setStatusVisible(true);
    this.hud.toast('المرحلة ' + lv.id + ' — ' + lv.name, 2200);
    const fine = typeof matchMedia === 'function' && matchMedia('(pointer:fine)').matches;
    this.hud.showHint(fine
      ? 'الأسهم أو A / D للحركة · مسافة للقفز · Shift للجري · S للجلوس<br>اجلس خلف صندوق أو تحت طاولة ليمرّ الكشاف دون أن يراك · اوصل إلى الراية'
      : 'اسحب للتحرك · لأعلى للقفز · لأسفل للجلوس<br>اجلس خلف صندوق أو تحت طاولة ليمرّ الكشاف · اوصل إلى الراية');
    if (this.rotated) window.setTimeout(() => this.hud.toast('أدِر هاتفك إلى الوضع الأفقي لتجربة أفضل', 3500), 2400);
  }

  /* ---------------- InputHost ---------------- */
  isPlaying(): boolean { return this.mode === 'play'; }
  onFirstGesture(): void { this.sfx.unlock(); this.hud.dismissHint(); }
  togglePause(): void { if (this.mode !== 'play') return; this.paused = !this.paused; this.hud.setPaused(this.paused); }
  toggleMute(): void { this.sfx.muted = !this.sfx.muted; this.hud.setMuted(this.sfx.muted); }
  toggleDebug(): void { this.debug = !this.debug; this.hud.setDebug(this.debug ? '' : null); }

  onTap(px: number, py: number): void {
    const p = this.player, wx = this.camera.x + (px - this.W / 2) / this.s, wy = this.camera.y + py / this.s;
    if (Math.abs(wx - p.x) < 55 && wy > p.y - 175 && wy < p.y + 15) {
      if (p.sit) this.input.pulseSit(); else this.input.pulseJump();      // لمس الشخصية: قفز / وقوف
    } else {
      this.input.target = wx;
    }
  }

  /* ---------------- الشاشة والاتجاه ---------------- */
  private layout(): { W: number; H: number } {
    const sw = innerWidth, sh = innerHeight, st = document.getElementById('stage') as HTMLElement;
    this.sw = sw;
    this.rotated = sh > sw && typeof matchMedia === 'function' && matchMedia('(pointer:coarse)').matches;
    if (this.rotated) {     // الهاتف عمودي: ندوّر المشهد 90° ليظهر أفقيًا
      st.style.width = sh + 'px'; st.style.height = sw + 'px'; st.style.transform = 'translate(' + sw + 'px,0) rotate(90deg)';
      return { W: sh, H: sw };
    }
    st.style.width = sw + 'px'; st.style.height = sh + 'px'; st.style.transform = 'none';
    return { W: sw, H: sh };
  }

  toLogical(cx: number, cy: number): { x: number; y: number } {
    return this.rotated ? { x: cy, y: this.sw - cx } : { x: cx, y: cy };
  }

  resize(): void {
    const dpr = Math.min(2, window.devicePixelRatio || 1), { W, H } = this.layout();
    this.canvas.width = Math.max(1, Math.round(W * dpr));
    this.canvas.height = Math.max(1, Math.round(H * dpr));
    this.W = W; this.H = H; this.dpr = dpr;
    this.s = Math.min(H / CFG.viewH, W / CFG.viewWmin);
    this.viewH = H / this.s;
    const c = this.ctx;
    this.bg.resize(c, H);
    const vg = c.createRadialGradient(W / 2, H * 0.55, Math.min(W, H) * 0.35, W / 2, H * 0.55, Math.max(W, H) * 0.78);
    vg.addColorStop(0, 'rgba(10,6,12,0)'); vg.addColorStop(1, 'rgba(10,6,12,.55)');
    this.vig = vg;
  }

  tryLandscape(): void {
    if (!(typeof matchMedia === 'function' && matchMedia('(pointer:coarse)').matches)) return;
    const lock = (): void => {
      try {
        const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
        if (o && o.lock) o.lock('landscape').catch(() => undefined);
      } catch { /* غير مدعوم */ }
    };
    const de = document.documentElement;
    if (!document.fullscreenElement && de.requestFullscreen) de.requestFullscreen().then(lock).catch(() => undefined);
    else lock();
  }

  private toggleFullscreen(): void {
    const de = document.documentElement;
    if (document.fullscreenElement) void document.exitFullscreen();
    else if (de.requestFullscreen) de.requestFullscreen().then(() => this.tryLandscape()).catch(() => undefined);
  }

  /* ---------------- التحديث والرسم ---------------- */
  private view(): View {
    return { W: this.W, H: this.H, s: this.s, viewH: this.viewH, cam: this.camera, time: this.time };
  }

  private step(dt: number): void {
    this.time += dt;
    const ctl = this.mode === 'play' ? this.input.poll(this.player) : IDLE_CONTROL;
    this.player.update(dt, ctl);
    this.particles.update(dt);
    this.session.update(dt, this.player, this.view(), this.world);
    this.camera.update(dt, this.player, this.viewH);
  }

  private render(dt: number): void {
    const c = this.ctx, W = this.W, H = this.H, s = this.s, cam = this.camera, v = this.view();
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.bg.draw(c, v);

    c.save();
    c.translate(W / 2 - cam.x * s, -cam.y * s);
    c.scale(s, s);
    this.drawWorld(c, v);
    c.restore();

    c.globalCompositeOperation = 'lighter';
    for (const e of this.embers) {
      e.y -= e.v * dt / H * s;
      e.x += (Math.sin(this.time * 0.6 + e.ph) * 6 - this.player.vx * 0.05) * dt / W;
      if (e.y < -0.02) { e.y = 1.02; e.x = Math.random(); }
      e.x = mod(e.x, 1);
      const a = clamp(0.25 + 0.35 * Math.sin(this.time * 2 + e.ph), 0.05, 0.6);
      c.fillStyle = 'rgba(255,170,70,' + a.toFixed(3) + ')';
      c.beginPath(); c.arc(e.x * W, e.y * H, e.r, 0, TAU); c.fill();
    }
    c.globalCompositeOperation = 'source-over';
    if (this.vig) { c.fillStyle = this.vig; c.fillRect(0, 0, W, H); }

    const d = this.input.drag;
    if (d) {
      const k = clamp(d.x - d.sx, -70, 70);
      c.lineWidth = 3; c.strokeStyle = 'rgba(247,181,0,.55)';
      c.beginPath(); c.arc(d.sx, d.sy, 38, 0, TAU); c.stroke();
      c.fillStyle = d.run ? 'rgba(242,121,26,.9)' : 'rgba(247,181,0,.8)';
      c.beginPath(); c.arc(d.sx + k, d.sy, 17, 0, TAU); c.fill();
    }
    this.updateHud(dt);
  }

  private drawWorld(c: CanvasRenderingContext2D, v: View): void {
    this.world.drawBack(c, v);

    const tg = this.input.target;
    if (tg !== null) {
      const r = 12 + Math.sin(this.time * 8) * 3;
      c.strokeStyle = 'rgba(247,181,0,.9)'; c.lineWidth = 2.5;
      c.beginPath(); c.ellipse(tg, Terrain.y(tg) - 1, r, r * 0.35, 0, 0, TAU); c.stroke();
    }

    this.player.draw(c);
    this.particles.draw(c);
    this.world.drawFront(c, v);                       // المخابئ أمام الشخصية
    if (this.player.hidden) this.player.peek(c);
    for (const l of this.session.lights) l.draw(c, this.time);
  }

  private updateHud(dt: number): void {
    const p = this.player, S = this.session;
    this.fps = lerp(this.fps, 1 / Math.max(dt, 0.0001), 0.05);
    this.hud.setLabel(p.hidden ? 'مختبئ' : STATE_AR[p.state]);
    this.hud.setAlert(this.mode === 'play' ? S.alert : 0);
    if (this.mode === 'play') this.hud.setStatus(S.lives, S.coins, S.totalCoins, S.fraction(p));
    if (this.debug && (this.dbgT += dt) > 0.2) {
      this.dbgT = 0;
      this.hud.setDebug(
        'fps    ' + this.fps.toFixed(0) + '\nstate  ' + p.state + '\nx      ' + p.x.toFixed(0) + '\ny      ' + p.y.toFixed(0) +
        '\nvx     ' + p.vx.toFixed(0) + '\nvy     ' + p.vy.toFixed(0) + '\nground ' + p.grounded + '\nhidden ' + p.hidden +
        '\nalert  ' + S.alert.toFixed(2) + '\nparts  ' + this.particles.list.length);
    }
  }

  /** حلقة اللعبة بخطوة فيزياء ثابتة. */
  start(): void {
    let last = performance.now(), acc = 0;
    const frame = (now: number): void => {
      requestAnimationFrame(frame);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (!this.paused) {
        acc += dt;
        while (acc >= CFG.fixedDt) { this.step(CFG.fixedDt); acc -= CFG.fixedDt; }
      }
      this.render(this.paused ? 0 : dt);
    };
    requestAnimationFrame(frame);
  }
}
