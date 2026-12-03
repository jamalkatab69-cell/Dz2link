import type { LevelDef } from '../levels/types';
import type { SaveData } from '../core/storage';

const $ = (id: string): HTMLElement => document.getElementById(id) as HTMLElement;

function el(tag: string, cls?: string, text?: string): HTMLElement {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

export interface EndInfo { win: boolean; stars: number; coins: number; totalCoins: number; time: number; hasNext: boolean }
export interface EndHandlers { next: () => void; retry: () => void; menu: () => void }

const stars = (n: number): string => '★'.repeat(n) + '☆'.repeat(3 - n);

/** كل عمليات DOM في مكان واحد: الحالة، الأرواح، القوائم، الرسائل. */
export class Hud {
  private lastLabel = '';
  private lastAlert = -1;
  private lastStatus = '';
  private hintGone = false;
  private toastTimer = 0;

  setLabel(t: string): void { if (t !== this.lastLabel) { this.lastLabel = t; $('stateChip').textContent = t; } }

  setAlert(level01: number): void {
    const w = Math.round(level01 * 100);
    if (w === this.lastAlert) return;
    this.lastAlert = w;
    $('alertFill').style.width = w + '%';
    $('alert').style.opacity = w > 1 ? '1' : '0';
  }

  setStatus(lives: number, coins: number, totalCoins: number, progress01: number): void {
    const s = lives + '|' + coins + '|' + totalCoins + '|' + Math.round(progress01 * 100);
    if (s === this.lastStatus) return;
    this.lastStatus = s;
    $('lives').textContent = '♥'.repeat(Math.max(0, lives));
    $('coins').textContent = '● ' + coins + '/' + totalCoins;
    $('prog').textContent = Math.round(progress01 * 100) + '%';
  }

  setStatusVisible(v: boolean): void { $('status').style.display = v ? 'flex' : 'none'; }
  setControlsVisible(v: boolean): void { $('stage').classList.toggle('in-menu', !v); }

  toast(msg: string, ms = 2600): void {
    const t = $('toast');
    t.textContent = msg; t.classList.remove('gone');
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => t.classList.add('gone'), ms);
  }

  flash(): void {
    const f = $('flash');
    f.style.transition = 'none'; f.style.opacity = '.6';
    requestAnimationFrame(() => { f.style.transition = 'opacity .7s ease'; f.style.opacity = '0'; });
  }

  showHint(html: string, ms = 11000): void {
    this.hintGone = false;
    const h = $('hint');
    h.innerHTML = html; h.classList.remove('gone');
    window.setTimeout(() => this.dismissHint(), ms);
  }
  dismissHint(): void { if (!this.hintGone) { this.hintGone = true; $('hint').classList.add('gone'); } }

  setPaused(p: boolean): void { $('veil').hidden = !p; $('btnPause').classList.toggle('active', p); }
  setMuted(m: boolean): void { $('btnSound').classList.toggle('off', m); }
  setDebug(text: string | null): void {
    const d = $('debug');
    d.hidden = text === null;
    if (text !== null) d.textContent = text;
    $('btnDebug').classList.toggle('active', text !== null);
  }

  onTool(id: 'btnPause' | 'btnSound' | 'btnDebug' | 'btnFull' | 'btnMenu', fn: () => void): void {
    $(id).addEventListener('click', fn);
  }

  /* ---------- القائمة الرئيسية ---------- */
  showMenu(levels: LevelDef[], save: SaveData, onPick: (index: number) => void): void {
    const m = $('menu');
    m.replaceChildren();
    m.hidden = false;
    const box = el('div', 'menu-box');
    box.append(el('h1', undefined, 'عدّاء الغروب'), el('p', 'sub', 'تسلّل تحت الكشاف… واختبئ حتى يمرّ'));
    const grid = el('div', 'levels');
    levels.forEach((lv, i) => {
      const locked = lv.id > save.unlocked;
      const b = el('button', 'lvl' + (locked ? ' locked' : '')) as HTMLButtonElement;
      b.disabled = locked;
      b.append(el('span', 'n', String(lv.id)), el('span', 'nm', locked ? 'مقفلة' : lv.name),
        el('span', 'st', stars(save.stars[String(lv.id)] ?? 0)));
      b.addEventListener('click', () => onPick(i));
      grid.append(b);
    });
    box.append(grid);
    m.append(box);
  }
  hideMenu(): void { $('menu').hidden = true; }

  /* ---------- نهاية المرحلة ---------- */
  showEnd(info: EndInfo, h: EndHandlers): void {
    const e = $('endCard');
    e.replaceChildren();
    e.hidden = false;
    const panel = el('div', 'panel' + (info.win ? ' win' : ' lose'));
    panel.append(el('h2', undefined, info.win ? 'نجحت في العبور!' : 'انكشفت!'));
    if (info.win) panel.append(el('div', 'bigstars', stars(info.stars)));
    panel.append(el('p', undefined, 'العملات: ' + info.coins + ' / ' + info.totalCoins + (info.win ? ' · الوقت: ' + Math.round(info.time) + ' ث' : '')));
    const row = el('div', 'row');
    const mk = (label: string, fn: () => void, primary = false): void => {
      const b = el('button', 'btn' + (primary ? ' primary' : ''), label);
      b.addEventListener('click', fn);
      row.append(b);
    };
    if (info.win && info.hasNext) mk('المرحلة التالية', h.next, true);
    mk(info.win ? 'إعادة' : 'حاول مجددًا', h.retry, !(info.win && info.hasNext));
    mk('القائمة', h.menu);
    panel.append(row);
    e.append(panel);
  }
  hideEnd(): void { $('endCard').hidden = true; }
}
