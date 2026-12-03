/**
 * ناقل أحداث بسيط: الكيانات تُصدر الأحداث، والصوت/الجسيمات/الواجهة تستمع إليها.
 * لإضافة حدث جديد: عرّفه هنا ثم emit() من أي مكان و on() من أي مكان.
 */
export interface GameEvents {
  jump: { x: number; y: number; dir: number };
  land: { x: number; y: number; impact: number };
  step: { x: number; y: number; dir: number; run: boolean };
  sit: { x: number; y: number };
  hide: { on: boolean };
  coin: { total: number };
  caught: { lives: number };
  levelComplete: { stars: number; coins: number; totalCoins: number; time: number };
  levelFailed: { coins: number };
}

type Handler<T> = (payload: T) => void;

export class EventBus {
  private map = new Map<keyof GameEvents, Set<Handler<never>>>();

  on<K extends keyof GameEvents>(type: K, fn: Handler<GameEvents[K]>): () => void {
    let set = this.map.get(type);
    if (!set) { set = new Set(); this.map.set(type, set); }
    set.add(fn as Handler<never>);
    return () => { set!.delete(fn as Handler<never>); };
  }

  emit<K extends keyof GameEvents>(type: K, payload: GameEvents[K]): void {
    const set = this.map.get(type);
    if (!set) return;
    for (const fn of set) (fn as Handler<GameEvents[K]>)(payload);
  }
}
