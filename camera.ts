import { CFG } from '../config';
import { clamp, damp } from './math';
import type { Player } from '../entities/player';
import { Terrain } from '../world/terrain';

export class Camera {
  x = 0;
  y = 0;

  snap(p: Player, viewH: number): void {
    this.x = p.x;
    this.y = p.y - CFG.playerAnchorY * viewH;
  }

  update(dt: number, p: Player, viewH: number): void {
    const look = p.dir * CFG.lookAhead * clamp(Math.abs(p.vx) / CFG.runSpeed, 0, 1);
    const gy = Terrain.y(p.x);
    const refY = gy + (p.y - gy) * 0.35;          // نتتبع الأرض أكثر من القفزة
    this.x = damp(this.x, p.x + look, CFG.camX, dt);
    this.y = damp(this.y, refY - CFG.playerAnchorY * viewH, CFG.camY, dt);
  }
}
