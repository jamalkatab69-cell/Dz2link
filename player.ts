import { CFG } from '../config';
import { approach, clamp, damp, hash, lerp, TAU } from '../core/math';
import type { EventBus } from '../core/events';
import type { Control } from '../input/input';
import { Terrain } from '../world/terrain';

const L1 = 20, L2 = 20, ANKLE = 8;                 // الفخذ، الساق، ارتفاع الكاحل
const RIM = 'rgba(255,160,70,.6)', COL_NEAR = '#07080b', COL_FAR = '#1c2027';

export type PlayerState = 'idle' | 'walk' | 'run' | 'sit' | 'jump' | 'fall' | 'land';

const POSE0 = (): Record<string, number> => ({ l0a: .05, l0k: .05, l1a: -.06, l1k: .05, a0u: .12, a0e: .1, a1u: -.1, a1e: .1, lean: 0, head: 0 });

/** اللاعب: فيزياء + آلة حالات + هيكل عظمي إجرائي (بدون صور). */
export class Player {
  x = 0; y = 0; vx = 0; vy = 0;
  grounded = true; dir = 1; face = 1; sit = false; hidden = false;
  state: PlayerState = 'idle';

  private phase = 0; private stepIdx = 0; private jumps = 0;
  private coyote = 0; private jumpBuf = 0; private cut = false;
  private landT = 0; private squash = 1; private slopeAng = 0; private t = 0;
  private turnT = 0; private hipH = 48;
  private pose = POSE0();

  constructor(private bus: EventBus) { this.reset(0); }

  reset(x: number): void {
    this.x = x; this.y = Terrain.y(x); this.vx = 0; this.vy = 0;
    this.grounded = true; this.sit = false; this.hidden = false;
    this.jumps = 0; this.jumpBuf = 0; this.landT = 0; this.squash = 1; this.state = 'idle';
  }

  private jump(): void {
    this.vy = -CFG.jumpSpeed; this.grounded = false; this.jumpBuf = 0; this.coyote = 0;
    this.jumps++; this.cut = false; this.sit = false; this.squash = 1.14;
    this.bus.emit('jump', { x: this.x, y: this.y, dir: this.dir });
  }

  private land(): void {
    const imp = this.vy, big = imp > 520;
    this.vy = 0; this.grounded = true; this.y = Terrain.y(this.x); this.jumps = 0;
    if (big && Math.abs(this.vx) < 150) this.landT = 0.16;
    this.squash = big ? 0.82 : 0.92;
    this.bus.emit('land', { x: this.x, y: this.y, impact: imp });
  }

  update(dt: number, c: Control): void {
    this.t += dt;
    if (this.grounded) { this.coyote = CFG.coyote; this.jumps = 0; } else this.coyote -= dt;

    if (c.sitPressed && this.grounded) { this.sit = !this.sit; if (this.sit) this.bus.emit('sit', { x: this.x, y: this.y }); }
    if (this.sit && (Math.abs(c.x) > 0.05 || c.jumpPressed)) this.sit = false;
    if (!this.grounded) this.sit = false;

    // أفقي
    let tv = 0;
    if (!this.sit && Math.abs(c.x) > 0.02) {
      tv = c.x * (c.run ? CFG.runSpeed : CFG.walkSpeed);
      const nd = Math.sign(c.x);
      if (nd !== this.dir) this.turnT = 0.18;
      this.dir = nd;
      if (this.grounded) tv *= clamp(1 + Math.sign(tv) * Terrain.slope(this.x) * CFG.slopeFactor, 0.6, 1.3);
    }
    let rate: number;
    if (this.grounded) rate = (tv === 0 || (this.vx !== 0 && Math.sign(tv) !== Math.sign(this.vx))) ? CFG.decel : CFG.accel;
    else rate = tv === 0 ? CFG.airDecel : CFG.airAccel;
    this.vx = approach(this.vx, tv, rate * dt);

    // قفز: تخزين مسبق + سماحية الحافة + ارتفاع متغير
    this.jumpBuf = c.jumpPressed ? CFG.jumpBuffer : this.jumpBuf - dt;
    if (!this.grounded && this.coyote <= 0 && this.jumps === 0) this.jumps = 1;
    if (this.jumpBuf > 0 && (this.grounded || this.coyote > 0 || this.jumps < CFG.maxJumps)) this.jump();
    if (!this.grounded && this.vy < 0 && !c.jumpHeld && !this.cut) {
      this.vy = Math.max(this.vy, -CFG.jumpSpeed * CFG.jumpCut); this.cut = true;
    }

    // تكامل
    if (this.grounded) {
      this.x += this.vx * dt;
      const gy = Terrain.y(this.x);
      if (gy - this.y > CFG.snap + Math.abs(this.vx) * dt * 1.5) { this.grounded = false; this.vy = 0; }
      else this.y = gy;
    } else {
      this.vy += CFG.gravity * dt;
      this.y += this.vy * dt; this.x += this.vx * dt;
      if (this.y >= Terrain.y(this.x) && this.vy >= 0) this.land();
    }

    this.slopeAng = damp(this.slopeAng, this.grounded ? Math.atan(Terrain.slope(this.x)) : 0, 14, dt);
    this.squash = damp(this.squash, 1, 14, dt);
    this.landT = Math.max(0, this.landT - dt);
    this.face = this.dir;                          // قلب فوري: لا يمر الجسم بعرض صفري (لا خط رفيع)
    this.turnT = Math.max(0, this.turnT - dt);

    if (this.grounded && !this.sit && Math.abs(this.vx) > 40) {
      this.phase += Math.abs(this.vx) * dt * 0.038;
      const idx = Math.floor((this.phase - Math.PI / 2) / Math.PI);
      if (idx !== this.stepIdx) {
        this.stepIdx = idx;
        this.bus.emit('step', { x: this.x, y: this.y, dir: this.dir, run: Math.abs(this.vx) > (CFG.walkSpeed + CFG.runSpeed) / 2 });
      }
    }

    const a = Math.abs(this.vx);
    if (!this.grounded) this.state = this.vy < 0 ? 'jump' : 'fall';
    else if (this.landT > 0) this.state = 'land';
    else if (this.sit) this.state = 'sit';
    else this.state = a > (CFG.walkSpeed + CFG.runSpeed) / 2 ? 'run' : a > 10 ? 'walk' : 'idle';

    this.animate(dt);
  }

  private animate(dt: number): void {
    const p = this.pose, t = this.t, a = Math.abs(this.vx);
    const rf = clamp((a - CFG.walkSpeed) / (CFG.runSpeed - CFG.walkSpeed), 0, 1);
    let T: Record<string, number>, rate: number;
    switch (this.state) {
      case 'walk': case 'run': {
        const ph = this.phase, amp = lerp(0.5, 0.95, rf), K = lerp(0.85, 1.75, rf), sw = lerp(0.5, 1.05, rf), el = lerp(0.4, 1.5, rf);
        const s0 = Math.sin(ph), co = Math.cos(ph), lean = lerp(0.05, 0.32, rf);
        T = {
          l0a: amp * s0, l0k: K * Math.max(0, co) + 0.1, l1a: -amp * s0, l1k: K * Math.max(0, -co) + 0.1,
          a0u: -sw * s0 + 0.08, a0e: el, a1u: sw * s0 + 0.08, a1e: el,
          lean, head: -lean * 0.6 + Math.sin(ph * 2) * 0.02
        };
        rate = 32; break;
      }
      case 'jump':
        T = { l0a: 0.95, l0k: 1.3, l1a: -0.35, l1k: 1.2, a0u: 2.4, a0e: 0.3, a1u: 2.0, a1e: 0.4, lean: 0.1, head: -0.1 };
        rate = 18; break;
      case 'fall': {
        const f = Math.sin(t * 14) * 0.08;
        T = { l0a: 0.45, l0k: 0.5, l1a: -0.3, l1k: 0.7, a0u: 1.7 + f, a0e: 0.2, a1u: 1.3 - f, a1e: 0.2, lean: 0, head: 0 };
        rate = 12; break;
      }
      case 'land':
        T = { l0a: 0.85, l0k: 1.55, l1a: 0.55, l1k: 1.5, a0u: 0.8, a0e: 0.6, a1u: 0.5, a1e: 0.6, lean: 0.35, head: -0.2 };
        rate = 30; break;
      case 'sit': {
        const b = Math.sin(t * 2) * 0.02;
        T = { l0a: 2.1, l0k: 0.95, l1a: 1.95, l1k: 0.85, a0u: 0.55, a0e: 0.9, a1u: 0.35, a1e: 1.0, lean: -0.05 + b, head: 0.05 + b };
        rate = 10; break;
      }
      default: {
        const b = Math.sin(t * 2.2) * 0.5 + 0.5;
        T = {
          l0a: 0.05, l0k: 0.05, l1a: -0.06, l1k: 0.05, a0u: 0.12 + b * 0.03, a0e: 0.1, a1u: -0.1 - b * 0.03, a1e: 0.1,
          lean: Math.sin(t * 1.1) * 0.01, head: Math.sin(t * 0.7) * 0.04
        };
        rate = 10;
      }
    }
    for (const k in T) p[k] = damp(p[k], T[k], rate, dt);
  }

  /* ---------------- الرسم ---------------- */
  draw(c: CanvasRenderingContext2D): void {
    const p = this.pose;
    const ext = (i: number): number => L1 * Math.cos(p['l' + i + 'a']) + L2 * Math.cos(p['l' + i + 'a'] - p['l' + i + 'k']);
    const hipH = Math.max(ext(0), ext(1)) + ANKLE;      // تلامس القدم الأدنى الأرض تلقائيًا
    this.hipH = hipH;
    const tk = this.turnT > 0 ? Math.sin(Math.PI * this.turnT / 0.18) : 0;     // انضغاط خفيف أثناء الالتفات
    const sq = this.squash, sx = (1 + (1 - sq) * 0.55) * (1 - 0.14 * tk);

    c.save();
    c.translate(this.x, this.y);
    c.rotate(this.slopeAng * 0.55);
    c.scale(this.face * sx, sq);
    this.parts(c, hipH, true);      // هالة الغروب الخارجية
    this.parts(c, hipH, false);     // السيلويت
    c.restore();
  }

  private drawEyes(c: CanvasRenderingContext2D, hx: number, hy: number): void {
    const bl = (this.t % 3.8) < 0.12 ? 0.15 : 1;     // رمشة
    c.fillStyle = '#fff';
    for (const ex of [13, 27]) { c.beginPath(); c.ellipse(hx + ex, hy + 3, 4.2, 4.2 * bl, 0, 0, TAU); c.fill(); }
  }

  /** عينان تطلّان من شق في المخبأ. */
  peek(c: CanvasRenderingContext2D): void {
    const sq = this.squash, sx = 1 + (1 - sq) * 0.55;
    c.save();
    c.translate(this.x, this.y); c.rotate(this.slopeAng * 0.55); c.scale(this.face * sx, sq);
    c.translate(0, -this.hipH); c.rotate(this.pose.lean); c.translate(0, -38); c.rotate(this.pose.head);
    c.fillStyle = 'rgba(5,4,7,.97)'; c.fillRect(6, -33, 32, 16);
    this.drawEyes(c, 2, -27);
    c.restore();
  }

  private parts(c: CanvasRenderingContext2D, hipH: number, rim: boolean): void {
    const p = this.pose;
    const col = (far: boolean): string => (rim ? RIM : far ? COL_FAR : COL_NEAR);
    const limb = (pts: number[], w: number, far: boolean): void => {
      c.lineCap = 'round'; c.lineJoin = 'round';
      c.strokeStyle = col(far); c.lineWidth = rim ? w + 4 : w;
      c.beginPath(); c.moveTo(pts[0], pts[1]);
      for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
      c.stroke();
    };
    const shape = (fn: () => void, far: boolean): void => {
      c.beginPath(); fn();
      if (rim) { c.lineJoin = 'round'; c.lineWidth = 4; c.strokeStyle = RIM; c.stroke(); }
      c.fillStyle = col(far); c.fill();
    };
    const inTorso = (fn: () => void): void => { c.save(); c.translate(0, -hipH); c.rotate(p.lean); fn(); c.restore(); };

    const arm = (i: number, far: boolean): void => inTorso(() => {
      const u = p['a' + i + 'u'], e = p['a' + i + 'e'];
      const sx = 0, sy = -33;
      const ex = sx + 17 * Math.sin(u), ey = sy + 17 * Math.cos(u);
      const hx = ex + 15 * Math.sin(u + e), hy = ey + 15 * Math.cos(u + e);
      limb([sx, sy, ex, ey, hx, hy], 9, far);
      shape(() => c.arc(hx, hy, 5.6, 0, TAU), far);
    });

    const leg = (i: number, far: boolean): void => {
      const a = p['l' + i + 'a'], k = p['l' + i + 'k'];
      const kx = L1 * Math.sin(a), ky = -hipH + L1 * Math.cos(a);
      const ax = kx + L2 * Math.sin(a - k), ay = ky + L2 * Math.cos(a - k);
      limb([0, -hipH, kx, ky, ax, ay], 11, far);
      shape(() => c.ellipse(ax + 5, ay + 2, 11, 6, -(a - k) * 0.4, 0, TAU), far);
    };

    const torso = (): void => inTorso(() => {
      c.scale(1, 1 + Math.sin(this.t * 2.2) * 0.012);
      shape(() => {
        c.moveTo(-13, 2); c.lineTo(-16.5, -13); c.quadraticCurveTo(-13.5, -26, -14, -34);
        c.quadraticCurveTo(-12, -40, -6, -41); c.lineTo(6, -41);
        c.quadraticCurveTo(12, -40, 14, -34); c.quadraticCurveTo(13.5, -26, 16.5, -13);
        c.lineTo(13, 2); c.quadraticCurveTo(0, 5, -13, 2);
      }, false);
      c.translate(0, -38); c.rotate(p.head);
      const hx = 2, hy = -27, rx = 33, ry = 29;
      shape(() => c.ellipse(hx, hy, rx, ry, 0, 0, TAU), false);
      shape(() => {                                      // الشعر المسنّن
        const N = 14;
        for (let i = 0; i <= N; i++) {
          const th = Math.PI * (1 + i / N), sp = (i & 1) ? 1.13 + hash(i) * 0.06 : 1.0;
          const x = hx + rx * sp * Math.cos(th), y = hy + ry * sp * Math.sin(th);
          if (i) c.lineTo(x, y); else c.moveTo(x, y);
        }
        c.closePath();
      }, false);
      shape(() => { c.moveTo(28, -42); c.lineTo(43, -31); c.lineTo(30, -30); c.closePath(); }, false);   // خصلة أمامية
      shape(() => c.arc(-31, -19, 6.5, 0, TAU), false);                                                   // الأذن
      shape(() => c.arc(35, -19, 3.6, 0, TAU), false);                                                    // الأنف
      if (!rim) this.drawEyes(c, hx, hy);
    });

    arm(1, true);
    leg(1, true);
    torso();
    leg(0, false);
    arm(0, false);
  }
}
