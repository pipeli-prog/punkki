// Rift / Abyss HUD (view): Time Attack timer, active-heat panel, the rift clear summary, the door-skip button,
// and a shared reward-reveal modal (bounty claims). Mode chip for the Abyss depth.
import { RAMPS, INK, WHITE, UI } from '../../../gfx/palette.js';
import { drawSprite } from '../../../gfx/sprite.js';
import { ICON } from '../../../art/sprites.js';
import { A, rect, text, region, alpha, panel, button, fitText, textBox, clamp, ease, icon } from '../../../ui/kit.js';
import { SCREEN_OVERLAYS } from '../../../ui/fight.js';
import { registerPhaseView, registerModal } from '../../../ui/screens/registry.js';
import { itemIcon } from '../../../ui/icons.js';
import { onFx, flash, banner, shake, spark, drawRays } from '../../../ui/fx.js';
import { planEntry } from '../../../sim/runflow.js';
import { HEATS, RIFT_TIERS, riftLeave } from '../rifts.js';
import { useSkip } from '../merchant.js';
import { M } from '../common.js';

const R = RAMPS;
const ui = { heat: false, rew: null };

SCREEN_OVERLAYS.push((G, run) => {
  if (!run || ['dead', 'victory', 'riftdone'].includes(run.phase)) return;
  const { W, L } = A, ext = run.ext || {};
  const boss = G.enemies.some(e => (e.boss || e.mini) && !e.dead) && run.phase === 'fight';
  // Time Attack
  if (ext.taLeft != null) {
    const s = Math.max(0, ext.taLeft), low = s < 20, y = L.FIELD + (boss ? 22 : 3);
    const str = `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    rect(W - 36, y - 1, 34, 10, INK); alpha(0.8, () => rect(W - 35, y, 32, 8, UI.panel));
    drawSprite(A.ctx, ICON.clock, W - 29, y + 8, { outline: false });
    text(str, W - 4, y + 1, low ? (Math.floor(A.t * 6) % 2 ? R.R[3] : WHITE) : WHITE, { align: 'right', outline: false });
    if (low && Math.floor(s) !== ui.tick) { ui.tick = Math.floor(s); A.sfx('tick'); }
  }
  // active heat: small icons on the right edge above the HP row; tap → panel
  const heat = ext.heat || [];
  if (heat.length && run.phase !== 'boon') {
    heat.forEach((h, i) => {
      const x = W - 14, y = L.PANEL - 4 - (heat.length - i) * 12;
      rect(x, y, 12, 11, INK); rect(x + 1, y + 1, 10, 9, R.R[0]);
      drawSprite(A.ctx, ICON[HEATS[h].icon] || ICON.flame, x + 6, y + 9, { outline: false });
    });
    const top = L.PANEL - 4 - heat.length * 12;
    region(W - 16, top - 2, 16, heat.length * 12 + 4, { onTap: () => { ui.heat = !ui.heat; A.sfx('ui'); }, button: true });
    if (ui.heat) {
      const h = 14 + heat.length * 20, y = Math.max(L.FIELD + 20, L.PANEL - 8 - h), x = 8, w = W - 28;
      panel(x, y, w, h, { fill: UI.panel, top: R.R[2] });
      text(`HEAT ${heat.length}  REWARDS +${heat.length * 30}%`, x + 5, y + 4, R.R[3], { outline: false });
      heat.forEach((hid, i) => {
        icon(HEATS[hid].icon, x + 9, y + 23 + i * 20, { outline: false });
        text(HEATS[hid].name.toUpperCase(), x + 18, y + 14 + i * 20, WHITE, { outline: false });
        textBox(HEATS[hid].desc.toUpperCase(), x + 18, y + 22 + i * 20, w - 22, 9, R.S[3], { maxLines: 1 });
      });
      region(x, y, w, h, { onTap: () => { ui.heat = false; }, button: true });
    }
  }
  // Abyss depth chip
  if (run.mode === 'abyss' && run.phase !== 'boon') {
    const d = (ext.seg || 0) * 12 + run.room;
    text(`ABYSS ${d}`, 4, L.FIELD + (boss ? 22 : 3), R.V[3], { outline: true });
  }
});

// door-skip token (merchant good): skip the next plain fight room
registerPhaseView('doors', () => {
  const G = A.game, run = G.run, m = M(G.profile), next = planEntry(run, run.room + 1);
  if (!(m.skips > 0) || !next || next.choice || next.type !== 'fight' || run.room + 2 > run.plan.length) return;
  const w = 64, x = A.W - w - 6, y = A.L.PANEL - 22;
  button(x, y, w, 16, `SKIP ROOM x${m.skips}`, () => { if (useSkip(G)) { A.sfx('whooshin'); flash(R.B[3], 0.3); banner('ROOM SKIPPED', R.B[3], { life: 1, y: A.L.FLOOR - 4, scale: 1 }); } }, { variant: 'blue' });
});

// rift clear summary
function lineRow(l, x, y, w, k) {
  const ox = Math.round((1 - ease.back(k)) * -24);
  panel(x + ox, y, w, 13, { fill: UI.panelHi, top: l.col || null });
  if (l.item) itemIcon(A.ctx, l.item, x + 8 + ox, y + 11, false);
  else if (l.icon && ICON[l.icon]) icon(l.icon, x + 8 + ox, y + 11, { outline: false });
  text(fitText(l.text, w - 22), x + 17 + ox, y + 3, l.col || WHITE, { outline: false });
}
registerPhaseView('riftdone', () => {
  const G = A.game, run = G.run, { W, L, ctx } = A, sum = run.ext.summary, T = RIFT_TIERS[run.ext.tier];
  if (!sum) return;
  if (ui.sumFor !== sum) { ui.sumFor = sum; ui.sumT = A.t; ui.cues = new Set(); }
  const t = A.t - ui.sumT;
  alpha(0.7 * clamp(t / 0.4, 0, 1), () => rect(0, 0, W, L.PANEL, INK));
  drawRays(ctx, { x: W / 2, y: L.FIELD + 30, t: Math.min(t, 1.5), life: 1e9, c: R[T.col][3], n: 12, len: 110 }, 0.7);
  const sk = clamp((t - 0.2) / 0.14, 0, 1);
  if (sk <= 0) return;
  if (sk >= 1 && !ui.cues.has('stamp')) { ui.cues.add('stamp'); shake(3); A.sfx('stamp'); flash(R[T.col][3], 0.4); }
  text('RIFT CLEARED!', W / 2, L.FIELD + 10 - (sk < 1 ? 6 : 0), R[T.col][3], { align: 'center', scale: 2 });
  text(T.name.toUpperCase(), W / 2, L.FIELD + 28, WHITE, { align: 'center' });
  const mm = Math.floor(sum.time / 60), ss = Math.floor(sum.time % 60);
  text(`${mm}:${String(ss).padStart(2, '0')}   HEAT ${run.ext.heat.length}   REWARDS x${sum.mult.toFixed(1)}`, W / 2, L.FIELD + 38, R.S[3], { align: 'center', outline: false });
  const x = 8, w = W - 16, y0 = L.FIELD + 50, n = Math.min(sum.lines.length, Math.floor((L.PANEL - y0 - 30) / 15));
  sum.lines.slice(0, n).forEach((l, i) => {
    const k = clamp((t - 0.6 - i * 0.18) / 0.2, 0, 1);
    if (k <= 0) return;
    if (!ui.cues.has('l' + i)) { ui.cues.add('l' + i); A.sfx(l.item ? 'epic' : 'coin'); spark(x + 10, y0 + i * 15 + 6, [l.col || R.G[3], WHITE], 6, 30); }
    lineRow(l, x, y0 + i * 15, w, k);
  });
  if (t > 0.8 + n * 0.18) button(x, L.PANEL - 24, w, 18, 'CONTINUE', () => { riftLeave(G); A.setTab('map'); }, { variant: 'gold' });
});

// generic reward reveal (bounty claims etc.): A.showRewards(title, lines)
A.showRewards = (title, lines, col = R.G[3]) => { ui.rew = { title, lines, col, t: A.t, cues: new Set() }; A.modal = 'modesRewards'; };
registerModal('modesRewards', {
  draw() {
    const r = ui.rew, { W, H, L } = A;
    if (!r) { A.modal = null; return; }
    const t = A.t - r.t;
    alpha(0.75 * clamp(t / 0.2, 0, 1), () => rect(0, 0, W, H, INK));
    region(0, 0, W, H, { onTap: () => {}, onDown: () => {} });
    const h = 54 + r.lines.length * 15, y = Math.round(L.FIELD + (L.TABS - L.FIELD - h) / 2), x = 8, w = W - 16;
    panel(x, y, w, h, { fill: UI.panel, top: r.col });
    drawRays(A.ctx, { x: W / 2, y: y + 12, t: Math.min(t, 1), life: 1e9, c: r.col, n: 10, len: 60 }, 0.4);
    text(fitText(r.title, w - 10), W / 2, y + 6, r.col, { align: 'center' });
    r.lines.forEach((l, i) => {
      const k = clamp((t - 0.25 - i * 0.16) / 0.2, 0, 1);
      if (k <= 0) return;
      if (!r.cues.has(i)) { r.cues.add(i); A.sfx('coin'); }
      lineRow(l, x + 4, y + 20 + i * 15, w - 8, k);
    });
    if (t > 0.4 + r.lines.length * 0.16) button(x + 8, y + h - 24, w - 16, 18, 'NICE!', () => { ui.rew = null; A.modal = null; }, { variant: 'gold' });
  },
});
onFx('riftstart', () => { A.sfx('boss'); flash(R.V[3], 0.5); });
onFx('riftclear', () => { A.sfx('victory'); });
onFx('skipdoor', () => { A.sfx('whooshin'); });
