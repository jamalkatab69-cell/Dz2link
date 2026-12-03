const KEY = 'sunset-runner-save-v1';

export interface SaveData {
  unlocked: number;                    // عدد المراحل المفتوحة
  stars: Record<string, number>;       // أفضل نجوم لكل مرحلة
  coins: Record<string, number>;       // أفضل عملات لكل مرحلة
}

export const Save = {
  load(): SaveData {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const d = JSON.parse(raw) as Partial<SaveData>;
        return { unlocked: Math.max(1, (d.unlocked ?? 1) | 0), stars: d.stars ?? {}, coins: d.coins ?? {} };
      }
    } catch { /* التخزين غير متاح */ }
    return { unlocked: 1, stars: {}, coins: {} };
  },
  store(d: SaveData): void {
    try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* تجاهل */ }
  },
  /** يسجّل نتيجة مرحلة ويفتح التالية. */
  record(levelId: number, stars: number, coins: number, totalLevels: number): SaveData {
    const d = this.load();
    const k = String(levelId);
    d.stars[k] = Math.max(d.stars[k] ?? 0, stars);
    d.coins[k] = Math.max(d.coins[k] ?? 0, coins);
    d.unlocked = Math.min(totalLevels, Math.max(d.unlocked, levelId + 1));
    this.store(d);
    return d;
  }
};
