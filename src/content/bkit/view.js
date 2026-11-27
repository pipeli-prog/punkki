// Shared view side for content pack B: hazards (drawn + tappable), fog, hold-to-beam, named wind-ups, SFX.
// Hazard look: HAZARD_ART[type] = (ctx, h, x, y, k, t) with k = 0..1 progress toward impact.
import { RAMPS, INK, WHITE } from '../../gfx/palette.js';
import { A, rect, text, region, fieldPos, alpha, fitText } from '../../ui/kit.js';
import { FX, onFx, spark, ring, puff, shake, flash, floatText, rnd, pick } from '../../ui/fx.js';
import { FIELD_OVERLAYS, ENEMY_DECOR, view } from '../../ui/fight.js';
import { tapHazard } from '../../sim/hazards.js';
import { registerSfx, tone, noise } from '../../audio.js';

const R = RAMPS;
export const HAZARD_ART = {};
const disc = (x, y, r, c) => { for (let yy = -r; yy <= r; yy++) { const hw = Math.round(Math.sqrt(r * r - yy * yy)); rect(x - hw, y + yy, hw * 2 + 1, 1, c); } };
const ellipse = (x, y, rx, ry, c, a = 1) => alpha(a, () => { for (let yy = -ry; yy <= ry; yy++) { const hw = Math.round(rx * Math.sqrt(1 - (yy * yy) / (ry * ry + 0.01))); rect(x - hw, y + yy, hw * 2 + 1, 1, c); } });
export { disc, ellipse };
const marker = (x, y, k, col) => { // ground warning ring: grows as impact nears
  const r = Math.round(9 - k * 3);
  ellipse(x, y, r, Math.max(2, Math.round(r * 0.4)), col, 0.25 + k * 0.4);
  if (Math.floor(A.t * (6 + k * 14)) % 2) ellipse(x, y, r + 2, Math.max(2, Math.round(r * 0.4)) + 1, col, 0.35);
};
const bolt = (x0, y0, x1, y1, col, seed) => {
  let x = x0; const n = 9;
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n, nx = x0 + (x1 - x0) * t1 + (i < n - 1 ? Math.sin(seed + i * 7.3) * 5 : 0);
    const ya = Math.round(y0 + (y1 - y0) * t0), yb = Math.round(y0 + (y1 - y0) * t1);
    for (let yy = ya; yy < yb; yy++) { const xx = Math.round(x + (nx - x) * (yy - ya) / Math.max(1, yb - ya)); rect(xx - 1, yy, 3, 1, col); rect(xx, yy, 1, 1, WHITE); }
    x = nx;
  }
};

Object.assign(HAZARD_ART, {
  bolt: (ctx, h, x, y, k, t) => {
    marker(x, y, k, R.G[3]);
    if (k > 0.7 && Math.floor(t * 20) % 2) bolt(x, 0, x, y, R.G[3], t * 9 + h.id);
    else if (k > 0.45) { rect(x, 4 + (k - 0.45) * 60, 1, 6, R.G[3]); }
    // tappable spark orb at the target
    disc(x, y - 6, 3, R.G[1]); disc(x, y - 6, 2, R.G[3]); rect(x, y - 7, 1, 2, WHITE);
  },
  meteor: (ctx, h, x, y, k, t) => {
    marker(x, y, k, R.O[2]);
    const my = Math.round(-6 + (y - 6 + 6) * k * k);
    for (let i = 1; i < 6; i++) rect(x - 1 + (i % 2), my - i * 3, 3 - (i > 3 ? 1 : 0), 3, i < 3 ? R.O[2] : R.O[1]);
    disc(x, my, 4, R.O[1]); disc(x, my, 3, R.O[2]); disc(x, my, 2, R.O[3]); rect(x - 1, my - 1, 1, 1, WHITE);
  },
  fire: (ctx, h, x, y, k, t) => {
    const f = Math.floor(t * 9 + h.id) % 3;
    rect(x - 3, y - 2, 7, 2, R.O[1]); rect(x - 2, y - 5 - f, 5, 3 + f, R.O[2]); rect(x - 1, y - 8 - f, 3, 3, R.O[3]); rect(x, y - 9 - f, 1, 2, WHITE);
  },
  invbomb: (ctx, h, x, y, k, t) => {
    ellipse(x, y, 7, 2, R.R[2], 0.3 + k * 0.4);
    const my = Math.round(-4 + (y - 12) * k);
    for (let i = 0; i < 6; i++) rect(x - 5 + i, my + i, 11 - i * 2, 1, i < 2 ? R.R[3] : R.R[2]);
    rect(x - 5, my - 1, 11, 1, INK); rect(x - 1, my + 2, 3, 1, WHITE);
  },
  eyes: (ctx, h, x, y, k, t) => {
    const blink = Math.floor(t * 3 + h.id) % 5 === 0;
    ellipse(x, y, 9, 4, R.V[1], 0.35);
    for (const dx of [-4, 3]) { rect(x + dx, y - 1, 3, blink ? 1 : 2, R.R[3]); rect(x + dx + 1, y - 1, 1, 1, WHITE); }
    for (let i = 0; i < h.taps; i++) rect(x - 3 + i * 4, y + 6, 2, 2, WHITE);
  },
  bomb: (ctx, h, x, y, k, t) => {
    disc(x, y - 4, 4, INK); disc(x, y - 4, 3, R.S[1]); rect(x - 2, y - 7, 2, 2, R.S[3]);
    rect(x + 2, y - 9, 1, 3, R.F[2]); if (Math.floor(t * 12) % 2) rect(x + 2, y - 11, 2, 2, R.O[3]);
    text(String(Math.max(0, Math.ceil(h.t))), x, y + 1, k > 0.6 ? R.R[3] : WHITE, { align: 'center' });
  },
  potion: (ctx, h, x, y, k, t) => {
    const c = R[h.ramp || 'T'];
    rect(x - 1, y - 12, 3, 2, R.W[2]); rect(x - 1, y - 10, 3, 2, R.W[3]);
    rect(x - 4, y - 8, 9, 7, c[2]); rect(x - 3, y - 7, 7, 1, c[3]); rect(x - 4, y - 1, 9, 1, c[1]); rect(x - 2, y - 6, 1, 2, WHITE);
    text(String(Math.max(0, Math.ceil(h.t))), x, y + 2, WHITE, { align: 'center' });
  },
  hex: (ctx, h, x, y, k, t) => {
    disc(x, y - 6, 5, R.V[1]); disc(x, y - 6, 4, R.V[2]); rect(x - 2, y - 7, 5, 3, R.V[3]); rect(x - 1, y - 6, 3, 1, INK); rect(x, y - 6, 1, 1, R.R[3]);
    text(String(Math.max(0, Math.ceil(h.t))), x, y + 1, WHITE, { align: 'center' });
  },
  cobweb: (ctx, h, x, y, k, t) => {
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4; for (let r = -7; r <= 7; r++) rect(x + Math.round(Math.cos(a) * r), y - 6 + Math.round(Math.sin(a) * r * 0.7), 1, 1, R.W[3]); }
    for (const r of [3, 6]) for (let a = 0; a < 16; a++) rect(x + Math.round(Math.cos(a * 0.39) * r), y - 6 + Math.round(Math.sin(a * 0.39) * r * 0.7), 1, 1, R.W[2]);
    text(String(Math.max(0, Math.ceil(h.t))), x, y + 1, WHITE, { align: 'center' });
  },
  tree: (ctx, h, x, y, k, t) => { // falling pine: NEVER tappable, never covers the field (it falls behind the action)
    ellipse(x, y, 7, 2, INK, 0.25 + k * 0.4);
    const ty = Math.round(-14 + (y - 2 + 14) * k * k);
    rect(x - 1, ty, 3, 5, R.F[1]);
    for (let i = 0; i < 4; i++) rect(x - 2 - i, ty - 3 - i * 3, 5 + i * 2, 3, i % 2 ? R.M[1] : R.M[2]);
  },
  heart: (ctx, h, x, y, k, t) => {
    const b = Math.floor(t * 5 + h.id) % 2;
    const c = h.bad ? R.V[2] : R.R[2];
    rect(x - 4, y - 9 - b, 3, 3, c); rect(x + 1, y - 9 - b, 3, 3, c); rect(x - 4, y - 7 - b, 8, 3, c); rect(x - 3, y - 4 - b, 6, 2, c); rect(x - 1, y - 2 - b, 2, 1, c);
    rect(x - 3, y - 8 - b, 1, 1, WHITE);
    text(String(Math.max(0, Math.ceil(h.t))), x, y + 1, WHITE, { align: 'center', outline: false });
  },
  fireshield: (ctx, h, x, y, k, t) => {
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + t * 2.5, fx = x + Math.cos(a) * 20, fy = y - 18 + Math.sin(a) * 15; rect(fx - 2, fy - 2, 5, 5, i % 2 ? R.O[2] : R.O[3]); rect(fx - 1, fy - 3, 3, 2, R.O[3]); }
    for (let i = 0; i < h.taps; i++) rect(x - 8 + i * 5, y + 2, 4, 3, WHITE);
  },
  corenode: (ctx, h, x, y, k, t) => {
    const p = 0.6 + Math.sin(t * 8) * 0.4;
    ellipse(x, y - 6, 12, 10, R.B[3], 0.18 * p); disc(x, y - 6, 6, R.V[1]); disc(x, y - 6, 5, R.V[3]); disc(x, y - 6, 3, WHITE);
    for (let i = 0; i < 4; i++) { const a = t * 3 + i * 1.57; rect(x + Math.cos(a) * 8, y - 6 + Math.sin(a) * 8, 1, 1, WHITE); }
    for (let i = 0; i < h.taps; i++) rect(x - 5 + i * 4, y + 3, 3, 3, WHITE);
    rect(x - 10, y + 9, 20, 2, INK); rect(x - 9, y + 9, Math.round(18 * (1 - k)), 1, R.B[3]);
  },
  fallback: (ctx, h, x, y, k, t) => { marker(x, y, k, R.R[2]); disc(x, y - 4, 3, R.R[2]); },
});

function drawHazards(ctx, G, t) {
  const list = G.hazards;
  if (!list || !list.length) return;
  for (const h of list) {
    if (h.dead) continue;
    const [x, y] = fieldPos(h.x, h.y), k = Math.max(0, Math.min(1, 1 - h.t / h.max));
    (HAZARD_ART[h.type] || HAZARD_ART.fallback)(ctx, h, x, y, k, t);
    if (h.name && k < 0.95 && h.label !== false) text(fitText(h.name, 90), x, y - 22, k > 0.6 ? R.R[3] : WHITE, { align: 'center' });
    if (h.taps && G.run.phase === 'fight') region(x - 13, y - 22, 26, 30, { onDown: () => tapHazard(G, h.id), hazard: h.id });
  }
}

// fog (Lumiukko): a drifting veil. Bars and wind-ups stay readable (they are drawn at low alpha under it).
function drawFog(ctx, G, t) {
  if (!(G.fogUntil > G.time)) { view.fogK = Math.max(0, (view.fogK || 0) - 0.03); } else view.fogK = Math.min(1, (view.fogK || 0) + 0.03);
  const k = view.fogK || 0;
  if (k <= 0) return;
  const { W, L } = A;
  for (let band = 0; band < 6; band++) {
    const y = L.FLOOR - 22 + band * 12, off = (t * (6 + band * 2) + band * 37) % W;
    ctx.globalAlpha = 0.2 * k;
    ctx.fillStyle = band % 2 ? R.W[3] : R.W[2];
    for (let x = -W; x < W * 2; x += 46) { const xx = x + off; ctx.fillRect(Math.round(xx), y + Math.round(Math.sin(xx * 0.07) * 2), 40, 7); ctx.fillRect(Math.round(xx + 6), y + 5, 28, 4); }
  }
  ctx.globalAlpha = 1;
}

// Deathray: a hold-to-beam from the player to the target
function drawBeam(ctx, G, t) {
  const b = G.p.beam;
  if (!b) return;
  const q = view.pos[b.uid]; if (!q) return;
  const { W, L } = A, x0 = W / 2, y0 = L.PANEL - 2, x1 = q.x, y1 = q.mid;
  const w = 2 + Math.min(3, Math.floor(b.t * 2));
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 0; i < steps; i += 1) {
    const f = i / steps, x = x0 + (x1 - x0) * f, y = y0 + (y1 - y0) * f;
    const j = Math.sin(f * 40 - t * 50) * 1;
    rect(x + j - w / 2 - 1, y, w + 2, 1, R.R[2]); rect(x + j - w / 2, y, w, 1, R.O[3]); rect(x + j - 0.5, y, 1 + (w > 3), 1, WHITE);
  }
  disc(Math.round(x1), Math.round(y1), 3 + (Math.floor(t * 20) % 2), R.O[3]); disc(Math.round(x1), Math.round(y1), 2, WHITE);
  if (Math.random() < 0.6) spark(x1, y1, [R.O[3], WHITE, R.R[3]], 2, 50);
  // heat gauge
  const heat = (G.p.beamHeat || 0) / 4;
  rect(W / 2 - 11, y0 - 10, 22, 4, INK); rect(W / 2 - 10, y0 - 9, Math.round(20 * (1 - heat)), 2, heat > 0.75 ? R.R[3] : R.O[3]);
}

FIELD_OVERLAYS.push(drawFog, drawHazards, drawBeam);

// state decorations: primed Yeti, armed Jellyfish, Masks phases, Colossus stone skin, auras, singing Mermaid, shielded Warlord
ENEMY_DECOR.push((e, g) => {
  const { ctx, x, feet, top, w, h, t } = g, mid = top + Math.round(h / 2);
  if (e.primed) { ellipse(x, feet, Math.round(w * 0.6), 4, R.B[3], 0.45 + 0.3 * Math.sin(t * 8)); if (Math.floor(t * 3) % 2) text('CHILL', x, top - 24, R.B[3], { align: 'center' }); }
  if (e.id === 'jellyfish' && e.armed && Math.floor(t * 9) % 3 === 0) { rect(x - 6 + Math.round(Math.random() * 12), top + Math.round(Math.random() * h), 1, 2, R.G[3]); }
  if (e.id === 'masks') {
    if (e.mode === 'warn' && Math.floor(t * 16) % 2) ellipse(x, mid, w / 2 + 2, h / 2 + 2, R.R[3], 0.6);
    if (e.mode === 'red') { ellipse(x, mid, w / 2 + 3, h / 2 + 3, R.R[2], 0.35 + 0.2 * Math.sin(t * 12)); text('REFLECT', x, top - 15, R.R[3], { align: 'center' }); }
  }
  if (e.stoneT > A.game.time) { ellipse(x, mid, w / 2 + 3, h / 2 + 3, R.S[3], 0.5); text('IMMUNE', x, top - 12, R.S[3], { align: 'center' }); }
  if (e.id === 'totem' || e.id === 'enchanter') { const r = 10 + Math.sin(t * 3) * 2; ellipse(x, feet, Math.round(r * 1.4), 4, e.id === 'totem' ? R.G[2] : R.B[3], 0.35); }
  if (e.id === 'mermaid' && e.singing && e.song > 0) for (let i = 0; i < 2; i++) text('~', x + (i ? 8 : -8), top - 2 - ((t * 14 + i * 6) % 12), R.P[3], { align: 'center', outline: false });
  if (e.id === 'curse' && e.cursing) ellipse(x, mid, w / 2 + 3, h / 2 + 3, R.V[2], 0.3 + 0.2 * Math.sin(t * 10));
  if (e.id === 'void') ellipse(x, mid, 18 + Math.round(Math.sin(t * 2) * 2), 10, R.V[1], 0.2);
  if (e.shield) ellipse(x, mid, w / 2 + 4, h / 2 + 4, R.O[3], 0.4);
  if (e.mode === 'goat') ellipse(x, feet, Math.round(w * 0.5), 3, R.W[3], 0.4);
  if (e.hidden && e.boss) { const k = Math.floor(t * 4) % 2; rect(x - 4, mid, 3, k ? 1 : 2, R.R[3]); rect(x + 2, mid, 3, k ? 1 : 2, R.R[3]); }
});
// events -> juice
const at = ev => ({ x: fieldPos(ev.x ?? 0.5, ev.y ?? 0.5)[0], y: fieldPos(ev.x ?? 0.5, ev.y ?? 0.5)[1] });
onFx('hazardLand', ev => {
  const { x, y } = at(ev);
  if (ev.htype === 'bolt') { flash(R.G[3], 0.3); shake(2); ring(x, y, R.G[3], 0.35); spark(x, y, [R.G[3], WHITE], 12, 80); A.sfx('zap'); }
  else if (ev.htype === 'meteor' || ev.htype === 'fire') { shake(2); ring(x, y, R.O[2], 0.35); spark(x, y, [R.O[3], R.O[2], R.G[3]], 14, 70); puff(x, y, 3, R.S[2]); A.sfx('burst'); }
  else if (ev.htype === 'tree') { shake(2); puff(x, y, 4, R.M[2]); }
  else { ring(x, y, R.R[2], 0.3); spark(x, y, [R.R[3], WHITE], 8, 50); }
});
onFx('hazardDefuse', ev => { const { x, y } = at(ev); spark(x, y - 6, [WHITE, R.B[3], R.G[3]], 10, 60); ring(x, y - 6, WHITE, 0.25); A.sfx('parry'); floatText(x, y - 14, 'DEFUSED', WHITE, { life: 0.6, rise: 8 }); });
onFx('hazardTap', ev => { const { x, y } = at(ev); spark(x, y - 6, [WHITE], 4, 40); A.sfx('jab'); });
onFx('beam', (ev, view2) => { A.sfx('beam'); });
onFx('beamOver', () => { A.sfx('break'); floatText(A.W / 2, A.L.PANEL - 24, 'OVERHEAT', R.R[3], { life: 1, rise: 8 }); });
onFx('say', (ev, v) => { const q = v.pos[ev.uid]; if (q) floatText(q.x, q.top - 12, ev.text, WHITE, { life: 1, rise: 8 }); });

registerSfx('beam', () => { tone(180, 260, 0.1, 'sawtooth', 0.08); noise(0.05, 0.08, 3000); });
registerSfx('hex', () => { tone(300, 120, 0.3, 'sawtooth', 0.12); });
registerSfx('freeze', () => { tone(1400, 2000, 0.2, 'triangle', 0.1); noise(0.1, 0.1, 5000); });
registerSfx('swoosh', () => { noise(0.2, 0.15, 800); tone(500, 150, 0.2, 'sine', 0.1); });
registerSfx('rift', () => { tone(80, 400, 0.5, 'sine', 0.15); tone(120, 600, 0.5, 'triangle', 0.08, 0.05); });

import './stairs.js';
import './demo.js';
