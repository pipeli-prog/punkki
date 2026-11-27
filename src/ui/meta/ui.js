// Shared widgets for the meta screens: sub-tabs, progress bars, cost labels, currency chips, scroll lists.
import { RAMPS, INK, WHITE, UI, RARITY } from '../../gfx/palette.js';
import { fmt } from '../../data/balance.js';
import { RARITIES } from '../../data/items.js';
import { A, rect, text, textWidth, icon, region, alpha, panel, button, fitText, clamp } from '../kit.js';
import { amount } from '../../meta/state.js';

const R = RAMPS;
export const rc = r => RARITY[RARITIES[r]?.id] || WHITE;

// dark backdrop for a tab screen
export function screenBg(bg, a = 0.84) { A.ctx.drawImage(bg, 0, 0); alpha(a, () => rect(0, 0, A.W, A.L.TABS, INK)); }

// sub-tabs row; list = [[id, label, badge?, locked?]]
export function subTabs(list, cur, y, onPick, { x0 = 4, w = null } = {}) {
  const n = list.length, tw = w || Math.floor((A.W - x0 * 2 - (n - 1) * 2) / n);
  list.forEach(([id, label, badge, locked], i) => {
    const x = x0 + i * (tw + 2), on = cur === id;
    const pressed = A.pressed && A.pressed.x === x && A.pressed.y === y;
    rect(x, y, tw, 12, INK); rect(x + 1, y + 1, tw - 2, 10, on ? UI.panelHi : pressed ? UI.panelEdge : UI.panel);
    if (on) rect(x + 1, y + 1, tw - 2, 1, R.G[2]);
    if (locked) icon('lock', x + tw / 2, y + 10, { outline: false });
    else text(fitText(label, tw - 4), x + tw / 2, y + 3, on ? WHITE : R.S[3], { align: 'center', outline: false });
    if (badge) { const bx = x + tw - 6; rect(bx - 1, y - 2, 6, 6, INK); rect(bx, y - 1, 4, 4, Math.floor(A.t * 3) % 2 ? R.R[3] : R.R[2]); }
    region(x, y, tw, 12, { onTap: () => { if (locked) { A.sfx('deny'); A.toast({ icon: 'lock', text: locked, pri: 2 }); return; } onPick(id); A.sfx('ui'); }, button: true });
  });
}

export function bar(x, y, w, h, frac, col = R.M[3], back = R.S[0]) {
  rect(x, y, w, h, INK);
  rect(x + 1, y + 1, w - 2, h - 2, back);
  const f = clamp(frac, 0, 1);
  if (f > 0) { rect(x + 1, y + 1, Math.max(1, Math.round((w - 2) * f)), h - 2, col); if (h > 3) rect(x + 1, y + 1, Math.max(1, Math.round((w - 2) * f)), 1, WHITE); }
}

// currency icon names + colours
export const CUR = {
  gold: ['coin', R.G[3]], gems: ['gem', R.B[3]], shards: ['shard', R.V[3]], sing: ['sing', R.V[3]], core: ['core', R.O[3]],
  lockpick: ['lockpick', R.S[3]], keychest: ['keychest', R.G[3]], gamble: ['ch_gamble', R.R[3]],
  'key:wood': ['key_wood', R.F[3]], 'key:iron': ['key_iron', R.S[3]], 'key:gold': ['key_gold', R.G[3]], 'key:mythic': ['key_mythic', R.V[3]],
};
// cost → draws "icon n icon n" right-aligned at (x,y); returns width. Red when you can't afford it.
export function costLabel(cost, x, y, { align = 'right', pr = A.game.profile } = {}) {
  const parts = Object.entries(cost || {}).filter(([, n]) => n > 0);
  const ws = parts.map(([c, n]) => textWidth(fmt(n)) + 10);
  const tot = ws.reduce((a, b) => a + b, 0) + Math.max(0, parts.length - 1) * 3;
  let xx = align === 'right' ? x - tot : align === 'center' ? x - tot / 2 : x;
  parts.forEach(([c, n], i) => {
    const [ic, col] = CUR[c] || (c.startsWith('token:') ? ['token', R.V[3]] : ['coin', WHITE]);
    icon(ic, xx + 4, y + 7, { outline: false });
    text(fmt(n), xx + 10, y, amount(pr, c) >= n ? col : R.R[2], { outline: false });
    xx += ws[i] + 3;
  });
  return tot;
}

// a currency chip (tap → info popup)
export function chip(cur, x, y, w = 36) {
  const [ic, col] = CUR[cur] || ['coin', WHITE];
  rect(x, y, w, 11, INK); rect(x + 1, y + 1, w - 2, 9, UI.panel);
  icon(ic, x + 6, y + 9, { outline: false });
  text(fitText(fmt(amount(A.game.profile, cur)), w - 14), x + w - 3, y + 2, col, { align: 'right', outline: false });
  region(x, y, w, 11, { onTap: () => { A.curInfo = cur; A.modal = 'curinfo'; A.sfx('ui'); }, button: true });
}

// Scrollable vertical list: rows of height h. state = { scroll }. drawRow(i, y) draws; onTap(i, x, y).
export function scrollList(state, n, x, top, w, bottom, h, drawRow, onTap) {
  const total = n * h, maxS = Math.max(0, total - (bottom - top));
  state.scroll = clamp(state.scroll || 0, 0, maxS);
  const ctx = A.ctx;
  ctx.save(); ctx.beginPath(); ctx.rect(x, top, w, bottom - top); ctx.clip();
  const first = Math.max(0, Math.floor(state.scroll / h)), last = Math.min(n - 1, Math.ceil((state.scroll + bottom - top) / h));
  const r0 = A.regions.length;
  for (let i = first; i <= last; i++) drawRow(i, Math.round(top + i * h - state.scroll));
  ctx.restore();
  // rows may register buttons: clip them to the list and let them scroll the list when dragged
  const drag = dy => { state.scroll = clamp(state.scroll - dy, 0, maxS); };
  for (let k = r0; k < A.regions.length; k++) {
    const g = A.regions[k];
    const y0 = Math.max(g.y, top), y1 = Math.min(g.y + g.h, bottom);
    if (y1 <= y0) { g.onTap = null; g.button = false; g.h = 0; continue; }
    g.y = y0; g.h = y1 - y0; g.onDrag = drag;
  }
  A.regions.splice(r0, 0, { x, y: top, w, h: bottom - top, onDrag: drag, onTap: onTap ? (px, py) => { const i = Math.floor((py - top + state.scroll) / h); if (i >= 0 && i < n) onTap(i, px, py); } : null });
  if (maxS > 0) { const hh = Math.max(8, (bottom - top) ** 2 / total); rect(x + w - 2, top + (bottom - top - hh) * state.scroll / maxS, 1, hh, R.S[3]); }
  return maxS;
}

// small "?" info button
export function infoButton(x, y, onTap) {
  rect(x, y, 9, 9, INK); rect(x + 1, y + 1, 7, 7, R.B[1]);
  text('?', x + 5, y + 1, WHITE, { align: 'center', outline: false });
  region(x - 2, y - 2, 13, 13, { onTap: () => { A.sfx('ui'); onTap(); }, button: true });
}

// two-tap confirm for irreversible actions (DESIGN pillar 4): returns true when armed state should fire
const armedAt = {};
export function confirmTap(key) {
  if (armedAt[key] && A.t - armedAt[key] < 2.5) { armedAt[key] = 0; return true; }
  armedAt[key] = A.t; A.sfx('ui'); return false;
}
export const isArmed = key => armedAt[key] && A.t - armedAt[key] < 2.5;

export { R, INK, WHITE, UI, fmt, button, panel, text, rect, icon, region, alpha, fitText, textWidth, clamp };

// A button whose label is its price (tap the price to buy). label (optional) sits above the cost.
export function costWidth(cost) { return Object.entries(cost || {}).filter(([, n]) => n > 0).reduce((s, [, n]) => s + textWidth(fmt(n)) + 13, -3); }
export function costButton(x, y, w, h, cost, onTap, { label = null, disabled = false, variant = 'gold' } = {}) {
  const pr = A.game.profile;
  const can = !disabled && Object.entries(cost || {}).every(([c, n]) => !(n > 0) || amount(pr, c) >= n);
  button(x, y, w, h, '', onTap, { variant: can ? variant : 'dim', disabled: !can });
  const pressed = can && A.pressed && A.pressed.x === x && A.pressed.y === y ? 1 : 0;
  if (label) text(fitText(label, w - 4), x + w / 2, y + 3 + pressed, can && variant === 'gold' ? INK : WHITE, { align: 'center', outline: false });
  const cw = costWidth(cost);
  const cy = label ? y + h - 9 : y + Math.round(h / 2) - 3;
  alpha(can ? 1 : 0.8, () => costLabel(cost, x + Math.round(w / 2 + cw / 2), cy + pressed));
}
