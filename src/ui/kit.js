// Shared view state + immediate-mode UI primitives (draw + hit regions registered per frame).
import { INK, WHITE, RAMPS, UI } from '../gfx/palette.js';
import { drawText, textWidth } from '../gfx/font.js';
import { drawSprite } from '../gfx/sprite.js';
import { ICON } from '../art/sprites.js';

// The app: filled in by main.js
export const A = {
  ctx: null, W: 165, H: 358, L: null, game: null, tab: 'fight', modal: null, settings: null,
  t: 0, regions: [], sfx: () => {}, save: () => {},
};

// ---------- layout (DESIGN §15.1) ----------
export function computeLayout(W, H, safeTop, safeBottom) {
  const SAFE_T = Math.max(safeTop, 6), SAFE_B = safeBottom;
  const HUD = SAFE_T;
  const TABS = H - SAFE_B - 24;
  const ACT = TABS - 30;
  const HPROW = ACT - 13;
  const PANEL = HPROW - 4;
  const FIELD = HUD + 13;
  const FLOOR = Math.round(FIELD + 1 + (PANEL - FIELD - 1) * 0.42);
  return { W, H, SAFE_T, SAFE_B, HUD, FIELD, TABS, ACT, HPROW, PANEL, FLOOR };
}

// enemy ground position (x,y in 0..1) → screen px (bottom-centre of sprite)
export function fieldPos(x, y) {
  const { W, L } = A;
  return [Math.round(14 + x * (W - 28)), Math.round(L.FLOOR + 14 + y * (L.PANEL - L.FLOOR - 26))];
}

// ---------- primitives ----------
export function rect(x, y, w, h, c) { const g = A.ctx; g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
export function alpha(a, fn) { const g = A.ctx, o = g.globalAlpha; g.globalAlpha = o * a; fn(); g.globalAlpha = o; }
export function text(s, x, y, c = WHITE, o = {}) { return drawText(A.ctx, s, x, y, c, o); }
export { textWidth };
export function icon(name, cx, bottom, o) { const r = ICON[name]; if (r) drawSprite(A.ctx, r, cx, bottom, o); }

// Text that must fit a box. fitText: one line, ellipsis ('..') when too wide. textBox: wraps into at most
// maxLines lines (last one ellipsised) and draws them, clipped to the box; returns the lines drawn.
export function fitText(s, maxW, scale = 1) {
  s = String(s);
  if (textWidth(s, scale) <= maxW) return s;
  while (s.length > 1 && textWidth(s + '..', scale) > maxW) s = s.slice(0, -1);
  return s.trimEnd() + '..';
}
export function textBox(s, x, y, w, h, c = WHITE, { lineH = 9, align = 'left', outline = false, maxLines = 99 } = {}) {
  const n = Math.max(1, Math.min(maxLines, Math.floor((h + lineH - 7) / lineH)));
  let lines = wrap(s, w);
  if (lines.length > n) {
    lines = lines.slice(0, n);
    let last = lines[n - 1];
    while (last.length > 1 && textWidth(last + '..') > w) last = last.slice(0, -1);
    lines[n - 1] = last.trimEnd() + '..';
  }
  lines = lines.map(l => fitText(l, w));
  clip(x - 1, y - 1, w + 2, h + 2, () => lines.forEach((l, i) => text(l, align === 'center' ? x + w / 2 : align === 'right' ? x + w : x, y + i * lineH, c, { align, outline })));
  return lines;
}
export function clip(x, y, w, h, fn) {
  const g = A.ctx; g.save(); g.beginPath(); g.rect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); g.clip();
  try { fn(); } finally { g.restore(); }
}

export function wrap(s, maxW) {
  const words = String(s).split(' '), lines = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (textWidth(t) > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
  }
  if (cur) lines.push(cur);
  return lines;
}

// A bevelled panel in the HUD style.
export function panel(x, y, w, h, { fill = UI.panelHi, edge = INK, top = null, inner = null } = {}) {
  rect(x, y, w, h, edge);
  rect(x + 1, y + 1, w - 2, h - 2, fill);
  if (top) rect(x + 1, y + 1, w - 2, 1, top);
  if (inner) { rect(x + 1, y + h - 2, w - 2, 1, inner); }
}

// ---------- hit regions ----------
// onDown fires on pointerdown (combat), onTap on pointerup without drag (UI buttons).
export function region(x, y, w, h, handlers) { A.regions.push({ x, y, w, h, ...handlers }); }
export function findRegion(px, py, key) {
  for (let i = A.regions.length - 1; i >= 0; i--) {
    const r = A.regions[i];
    if (px >= r.x && px < r.x + r.w && py >= r.y && py < r.y + r.h) {
      if (r.block) return null;
      if (!key || r[key]) return r;
    }
  }
  return null;
}

// Button: returns nothing; registers its region. variant: 'gold' | 'blue' | 'red' | 'dim'
const VARIANTS = {
  gold: [RAMPS.G[1], RAMPS.G[2], RAMPS.G[3], INK],
  blue: [RAMPS.B[0], RAMPS.B[1], RAMPS.B[2], WHITE],
  red: [RAMPS.R[0], RAMPS.R[1], RAMPS.R[2], WHITE],
  green: [RAMPS.M[0], RAMPS.M[1], RAMPS.M[2], WHITE],
  dim: [UI.panel, UI.panelHi, UI.panelEdge, RAMPS.S[3]],
};
export function button(x, y, w, h, label, onTap, { variant = 'blue', disabled = false, iconName = null, small = false } = {}) {
  const [d, m, l, tc] = VARIANTS[disabled ? 'dim' : variant];
  const pressed = !disabled && A.pressed && A.pressed.x === x && A.pressed.y === y;
  rect(x, y, w, h, INK);
  rect(x + 1, y + 1, w - 2, h - 2, pressed ? d : m);
  rect(x + 1, y + 1, w - 2, 1, pressed ? m : l);
  rect(x + 1, y + h - 2, w - 2, 1, d);
  let tx = x + w / 2;
  const ty = Math.round(y + h / 2 - 3) + (pressed ? 1 : 0);
  if (iconName) {
    const iw = textWidth(label) + 11;
    icon(iconName, x + w / 2 - iw / 2 + 4, ty + 7, { outline: false });
    tx += 5;
  }
  text(fitText(label, w - 4 - (iconName ? 11 : 0)), tx, ty, tc, { align: 'center', outline: false });
  // every button clicks (sfx() de-duplicates when the handler plays its own sound)
  if (!disabled) region(x, y, w, h, { onTap: (...a) => { A.sfx('ui'); onTap(...a); }, button: true });
  else region(x, y, w, h, { onTap: () => A.sfx('deny'), button: true });
}

export const ease = {
  out: t => 1 - (1 - t) ** 3,
  in: t => t * t * t,
  inOut: t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  back: t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2,
};
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
