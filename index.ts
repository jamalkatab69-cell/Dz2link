import type { LevelDef } from './types';
import l1 from './level1.json';
import l2 from './level2.json';
import l3 from './level3.json';
import l4 from './level4.json';

/** ترتيب المراحل في اللعبة. لإضافة مرحلة: أنشئ levelN.json وأضفه هنا. */
export const LEVELS: LevelDef[] = [l1, l2, l3, l4];
