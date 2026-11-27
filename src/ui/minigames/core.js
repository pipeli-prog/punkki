// Minigames (DESIGN §11, §18): Lockpick, Conduit, Gambler cups, Falling Rocks. One modal overlay drives them all.
//   startMinigame(id, { tier, practice, onDone(result), stake, title })
//     tier     lockpick: 0/1/2 = 2x2/3x3/4x4 (omit: the player picks the size) · others: optional difficulty
//     practice free run, no rewards (result.practice = true)
//     onDone   called once with the result when the game ends; may return reward lines
//              [{ icon | item, text, col }] that the result card reveals one by one. Omitted (and not practice):
//              the default rewards from content/modes/rewards.js are granted (shop chests use this).
//   result: { id, ok, practice, skipped, ...game specific }  (lockpick: size, mistakes · conduit: hits, tier ·
//           cups: wins, cashed, payout · rocks: smashed, landed, total)
// The sim is paused while a minigame is open (it is a modal). All timing uses real time (A.t).
import { RAMPS, INK, WHITE, UI } from '../../gfx/palette.js';
import { A, rect, text, region, alpha, panel, button, textBox, fitText, ease, clamp, icon } from '../kit.js';
import { registerModal } from '../screens/registry.js';
import { itemIcon } from '../icons.js';
import { flash, shake } from '../fx.js';
import { grantMinigame, MINIGAME_INFO } from '../../content/modes/rewards.js';

const R = RAMPS;
export const MG = { cur: null };
const GAMES = {};
// def: { title, sub(m), info?: lines, init(m), draw(m, box, dt), intro?(m, box) (custom start buttons) }
export function registerMinigame(id, def) { GAMES[id] = def; }

export function startMinigame(id, opts = {}) {
  const def = GAMES[id];
  if (!def) return false;
  const m = MG.cur = { id, def, tier: opts.tier, practice: !!opts.practice, onDone: opts.onDone, stake: opts.stake, title: opts.title || def.title,
    state: 'intro', t0: A.t, last: A.t, cues: new Set(), lines: [], showInfo: false, fx: [], allowLeave: opts.allowLeave ?? true };
  def.init?.(m);
  A.modal = 'minigame';
  A.sfx('whooshin');
  return true;
}
export const minigameOpen = () => A.modal === 'minigame' && !!MG.cur;

// Called by a game when it starts playing (after the intro).
export function begin(m) { m.state = 'play'; m.tPlay = A.t; A.sfx('ui'); }
// Called by a game when it ends.
export function finish(m, result) {
  if (m.state === 'result') return;
  m.state = 'result'; m.resT = A.t;
  m.result = { id: m.id, practice: m.practice, ...result };
  let lines;
  if (m.onDone) lines = m.onDone(m.result);
  else if (!m.practice && !result.skipped) lines = grantMinigame(A.game, m.id, m.result);
  m.lines = Array.isArray(lines) ? lines : [];
  if (result.skipped) { close(); return; }
  if (result.ok) { flash(R.G[3], 0.35); A.sfx('victory'); } else { shake(2); A.sfx('break'); }
}
function close() { MG.cur = null; if (A.modal === 'minigame') A.modal = null; }
export const cue = (m, n) => (m.cues.has(n) ? false : (m.cues.add(n), true));

// Tiny per-minigame particle list (the field FX layer is paused under the modal).
export function burst(m, x, y, cols, n = 8, sp = 50, g = 90) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = sp * (0.4 + Math.random() * 0.8);
    m.fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - sp * 0.4, g, life: 0.4 + Math.random() * 0.4, c: cols[i % cols.length] });
  }
}
export function pop(m, x, y, s, c) { m.fx.push({ x, y, vx: 0, vy: -18, g: 0, life: 0.8, c, s }); }
function drawParts(m, dt) {
  const g = A.ctx;
  for (const p of m.fx) {
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt;
    if (p.s) text(p.s, Math.round(p.x), Math.round(p.y), p.c, { align: 'center' });
    else { g.fillStyle = p.c; g.fillRect(Math.round(p.x), Math.round(p.y), 1, 1); }
  }
  m.fx = m.fx.filter(p => p.life > 0);
}

export function minigameBox() {
  const { W, L } = A;
  return { x: 5, y: L.FIELD + 4, w: W - 10, h: L.TABS - L.FIELD - 8 };
}

function drawMinigame() {
  const m = MG.cur;
  if (!m) { A.modal = null; return; }
  const { W, H, L } = A;
  const dt = Math.min(0.05, A.t - m.last); m.last = A.t;
  const k = clamp((A.t - m.t0) / 0.2, 0, 1);
  alpha(0.75 * k, () => rect(0, 0, W, H, INK));
  region(0, 0, W, H, { onDown: () => {}, onTap: () => {} }); // swallow taps outside the panel
  const b = minigameBox();
  const off = Math.round((1 - ease.out(k)) * 24);
  panel(b.x, b.y + off, b.w, b.h, { fill: UI.panel, top: m.def.col || R.V[2] });
  const box = { x: b.x + 4, y: b.y + 16 + off, w: b.w - 8, h: b.h - 20 };
  text(fitText(m.title, b.w - 30), W / 2, b.y + 5 + off, m.def.col || R.V[3], { align: 'center' });
  if (m.practice) text('PRACTICE', b.x + b.w - 4, b.y + 5 + off, R.S[3], { align: 'right', outline: false });
  if (k < 1) return;
  if (m.state === 'intro') drawIntro(m, box);
  else if (m.state === 'play') m.def.draw(m, box, dt);
  else drawResult(m, box);
  drawParts(m, dt);
}

function drawIntro(m, box) {
  const { x, y, w, h } = box;
  m.def.preview?.(m, box);
  if (m.showInfo && (m.def.info || MINIGAME_INFO[m.id])) {
    const lines = m.def.info || MINIGAME_INFO[m.id];
    panel(x, y + 4, w, h - 44, { fill: UI.panelHi, top: R.B[2] });
    text('DROP RATES', x + w / 2, y + 9, R.B[3], { align: 'center' });
    lines.forEach((l, i) => text(fitText(l, w - 10), x + 5, y + 22 + i * 9, i % 2 ? R.S[3] : WHITE, { outline: false }));
  } else {
    textBox(m.def.howto, x + 4, y + h - 92, w - 8, 36, R.S[3], { align: 'center', lineH: 9 });
  }
  if (MINIGAME_INFO[m.id] || m.def.info) button(x + w - 18, y - 14, 16, 12, 'i', () => { m.showInfo = !m.showInfo; }, { variant: 'dim' });
  if (m.def.intro) m.def.intro(m, { x, y: y + h - 50, w, h: 50 });
  else button(x + 10, y + h - 44, w - 20, 20, 'START', () => begin(m), { variant: 'gold' });
  if (m.allowLeave) button(x + 10, y + h - 20, w - 20, 14, m.practice ? 'CLOSE' : 'WALK AWAY', () => finish(m, { ok: false, skipped: true }), { variant: 'dim' });
}

function drawResult(m, box) {
  const { x, y, w, h } = box, t = A.t - m.resT;
  m.def.draw?.(m, box, 0, true);
  alpha(clamp(t / 0.3, 0, 1) * 0.7, () => rect(x, y, w, h, INK));
  const sk = clamp(t / 0.14, 0, 1), sc = sk < 1 ? 3 : 2;
  if (sk >= 1 && cue(m, 'stamp')) { A.sfx('stamp'); shake(2); }
  const ok = m.result.ok, title = m.result.label || (ok ? 'SUCCESS!' : 'FAILED');
  text(title, A.W / 2, y + 20 - (sc - 2) * 4, ok ? R.G[3] : R.R[3], { align: 'center', scale: sc });
  if (m.result.sub) text(fitText(m.result.sub, w - 8), A.W / 2, y + 40, WHITE, { align: 'center' });
  let yy = y + 56;
  if (m.practice) text('PRACTICE: NO REWARD', A.W / 2, yy, R.S[3], { align: 'center' });
  m.lines.slice(0, 9).forEach((l, i) => {
    const lk = clamp((t - 0.35 - i * 0.22) / 0.18, 0, 1);
    if (lk <= 0) return;
    if (cue(m, 'line' + i)) { A.sfx(l.item && l.item.r >= 3 ? 'epic' : 'coin'); burst(m, x + 12, yy + i * 14 + 4, [l.col || R.G[3], WHITE], 6, 30, 40); }
    const ox = Math.round((1 - ease.back(lk)) * -20);
    panel(x + 4 + ox, yy + i * 14 - 2, w - 8, 13, { fill: UI.panelHi, top: l.col || null });
    if (l.item) itemIcon(A.ctx, l.item, x + 12 + ox, yy + i * 14 + 9, false);
    else if (l.icon) icon(l.icon, x + 12 + ox, yy + i * 14 + 9, { outline: false });
    text(fitText(l.text, w - 30), x + 22 + ox, yy + i * 14 + 1, l.col || WHITE, { outline: false });
  });
  if (t > 0.5 + m.lines.length * 0.22) button(x + 10, y + h - 22, w - 20, 18, 'CONTINUE', () => close(), { variant: 'gold' });
}

registerModal('minigame', { draw: drawMinigame });
