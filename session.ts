import { CFG } from '../config';
import { clamp } from './math';
import type { EventBus } from './events';
import type { View } from './types';
import { Player } from '../entities/player';
import { Searchlight } from '../entities/searchlight';
import type { LevelDef } from '../levels/types';
import type { World } from '../world/world';

/**
 * جلسة مرحلة واحدة: الأرواح، العملات، الكشافات، الاختباء، الكشف، الفوز والخسارة.
 * وضع preview يُستخدم خلف القائمة الرئيسية (لا كشف ولا فوز).
 */
export class Session {
  lives: number;
  coins = 0;
  caught = 0;
  time = 0;
  alert = 0;
  done = false;
  readonly lights: Searchlight[];
  private grace = CFG.startGrace;
  private safeT = 0;
  private lastSafeX = 0;

  constructor(readonly level: LevelDef, private bus: EventBus, readonly preview: boolean, readonly totalCoins: number) {
    this.lives = level.lives;
    this.lights = level.lights.map((d, i) => new Searchlight(d, i));
  }

  update(dt: number, p: Player, v: View, w: World): void {
    this.time += dt;
    if (this.grace > 0) this.grace -= dt;

    // الاختباء: على الأرض، بسرعة المشي أو أقل، وبارتفاع أقل من ارتفاع المخبأ
    const ph = p.sit ? CFG.playerHSit : CFG.playerHStand;
    const hid = p.grounded && Math.abs(p.vx) < CFG.runSpeed * 0.8 && !!w.props.hideAt(p.x, ph);
    if (hid !== p.hidden) { p.hidden = hid; this.bus.emit('hide', { on: hid }); }

    const graceOn = this.preview || this.grace > 0;
    let maxA = 0;
    for (const l of this.lights) { l.update(dt, v, p, graceOn); if (l.alert > maxA) maxA = l.alert; }
    this.alert = maxA;

    if (p.hidden) { this.safeT += dt; if (this.safeT > 0.5) this.lastSafeX = p.x; } else this.safeT = 0;
    if (this.preview || this.done) return;

    const got = w.collect(p.x, p.y - 70);
    if (got) { this.coins += got; this.bus.emit('coin', { total: this.coins }); }

    if (maxA >= 1) { this.onCaught(p); return; }
    if (p.x >= this.level.goalX) this.win();
  }

  fraction(p: Player): number { return clamp(p.x / this.level.goalX, 0, 1); }

  private onCaught(p: Player): void {
    this.lives--; this.caught++;
    this.bus.emit('caught', { lives: this.lives });
    if (this.lives <= 0) {
      this.done = true;
      this.bus.emit('levelFailed', { coins: this.coins });
      return;
    }
    p.reset(this.lastSafeX);
    for (const l of this.lights) l.reset(p.x);
    this.grace = CFG.respawnGrace;
  }

  private win(): void {
    this.done = true;
    const stars = this.caught === 0 ? 3 : this.caught === 1 ? 2 : 1;
    this.bus.emit('levelComplete', { stars, coins: this.coins, totalCoins: this.totalCoins, time: this.time });
  }
}
