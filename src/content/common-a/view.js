// Shared view layer for content pack A: hazard / special / buff decorations, hazard FX + SFX, shared entrances.
import { RAMPS, INK, WHITE } from '../../gfx/palette.js';
import { tintOf } from '../../gfx/sprite.js';
import { ENEMY } from '../../art/sprites.js';
import { A, rect, text } from '../../ui/kit.js';
import { ENEMY_DECOR, FIELD_OVERLAYS } from '../../ui/fight.js';
import { FX, spark, puff, ring, shake, flash, floatText, onFx, rnd } from '../../ui/fx.js';
import { registerSfx, tone, noise, arp } from '../../audio.js';
import { ENTRANCES } from '../../ui/anim.js';
import { fieldPos } from '../../ui/kit.js';

const R = RAMPS;
const ramp = def => R[def.col || 'W'];

// ---------------------------------------------------------------- decorations
ENEMY_DECOR.push((e, g) => {
  const { ctx, x, feet, top, w, h, t } = g;
  const def = e.def, G = A.game;
  // ---- hazards: fuse ring, tap pips, urgent blink
  if ((def.hazard || def.timerBar || def.rock) && !e.dead) {
    const c = ramp(def), solid = def.fuse > 90, k = def.rock ? e.hp / def.taps : solid ? 1 : Math.max(0, e.fuse / def.fuse);
    const urgent = !solid && e.fuse < 1.2;
    const pulse = urgent ? (Math.floor(t * 10) % 2) : Math.sin(t * 4 + e.uid) * 0.5 + 0.5;
    ctx.globalAlpha = urgent ? 0.7 : 0.25 + pulse * 0.2;
    ctx.fillStyle = c[2]; ctx.fillRect(Math.round(x - w * 0.6), feet - 1, Math.round(w * 1.2), 2);
    ctx.globalAlpha = 1;
    g.bar(x, top - 6, Math.max(14, Math.min(24, w)), k, c[2], c[3]);
    if (def.taps > 1) for (let i = 0; i < def.taps; i++) rect(x - (def.taps * 4) / 2 + i * 4 + 1, top - 11, 3, 3, i < e.hp ? WHITE : R.S[1]);
    if (urgent) text('!', x, top - 20 - (Math.floor(t * 12) % 2), R.R[3], { align: 'center' });
    else if (def.rock) text('BREAK IT!', x, top - 16, c[3], { align: 'center' });
    else if (e.born > G.time - 2.2) text('TAP', x, top - 16, c[3], { align: 'center' });
  }
  // ---- boss specials (charging beams, curses, nightfall...)
  if (e.special) {
    const s = e.special, k = 1 - s.t / s.max, c = s.col ? R[s.col] : R.V;
    const bw = 34, by = top - 10;
    rect(x - bw / 2 - 1, by - 1, bw + 2, 5, INK); rect(x - bw / 2, by, bw, 3, c[0]);
    rect(x - bw / 2, by, Math.round(bw * k), 3, c[2]); rect(x - bw / 2, by, Math.round(bw * k), 1, c[3]);
    const late = s.t < 0.5;
    text(s.name, x, by - 9 - (late && Math.floor(t * 14) % 2 ? 1 : 0), late && Math.floor(t * 16) % 2 ? WHITE : c[3], { align: 'center' });
  }
  // ---- empowered by a Druid: red-orange aura
  if (e.buffUntil > G.time && !e.object) {
    const rows = ENEMY[e.sprite]; if (rows) {
      const glow = tintOf(rows, R.O[2], { flip: g.flip });
      ctx.globalAlpha = 0.4 + 0.25 * Math.sin(t * 9);
      for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.drawImage(glow, Math.round(x - w / 2) + ox, top + oy, w, h);
      ctx.globalAlpha = 1;
    }
    text('x2', x + w / 2 + 2, top + 2, R.O[3]);
  }
  // ---- druid casting
  if (e.cast && !e.cast.to.dead) {
    const [tx, ty] = fieldPos(e.cast.to.x, e.cast.to.y);
    const k = 1 - e.cast.t / 0.9;
    ctx.globalAlpha = 0.35 + k * 0.5;
    for (let i = 0; i < 14 * k; i++) { const f = i / 14; ctx.fillStyle = f % 0.2 < 0.1 ? R.M[3] : R.O[3]; ctx.fillRect(Math.round(x + (tx - x) * f), Math.round(top + 4 + (ty - 12 - top - 4) * f - Math.sin(f * 3.14) * 6), 1, 1); }
    ctx.globalAlpha = 1;
  }
  // ---- Banshee wail aura (player damage -30%) and Zombie regeneration
  if (def.playerDmgMult && !e.dead) {
    const k = (t * 0.9 + e.uid * 0.3) % 1;
    ctx.globalAlpha = 0.5 * (1 - k); ctx.strokeStyle = R.B[3]; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x, top + h / 2, 6 + k * 22, 4 + k * 14, 0, 0, 6.28); ctx.stroke(); ctx.globalAlpha = 1;
    text('-30%', x + w / 2 + 2, top + 4, R.B[3]);
  }
  if (e.regen && Math.random() < 0.12) spark(x + rnd(-w / 2, w / 2), top + h * 0.6, [R.M[3], R.T[3]], 1, 6, { up: 18, g: -8 });
  // ---- mimic tells: shiver glints
  if (e.shiver) {
    if (Math.floor(t * 12) % 2) { ctx.globalAlpha = 0.45; ctx.drawImage(tintOf(ENEMY.chest, '#ffffff'), Math.round(x - w / 2), top, w, h); ctx.globalAlpha = 1; }
    text('!', x, top - 10 - (Math.floor(t * 10) % 2), R.R[3], { align: 'center' });
  }
});

// ---------------------------------------------------------------- hazard / generic events
const BOOM = {
  sporecloud: p => { puff(p.x, p.y, 10, R.V[2]); spark(p.x, p.y - 8, [R.T[3], R.V[3]], 24, 70); floatText(p.x, p.y - 26, 'SPORES!', R.V[3]); },
  web: p => { spark(p.x, p.y - 6, [WHITE, R.W[2]], 16, 50); floatText(p.x, p.y - 22, 'TANGLED!', R.W[3]); },
  egg: p => { spark(p.x, p.y - 4, [R.W[3], R.V[2]], 14, 60); floatText(p.x, p.y - 22, 'HATCHED!', R.R[3]); },
};
const DEFUSE = {
  sporecloud: p => { puff(p.x, p.y, 6, R.T[2]); spark(p.x, p.y - 8, [R.T[3], WHITE], 12, 50); floatText(p.x, p.y - 22, 'BLOWN AWAY', R.T[3]); },
  web: p => { spark(p.x, p.y - 6, [WHITE], 10, 40); floatText(p.x, p.y - 22, 'CUT!', WHITE); },
  egg: p => { spark(p.x, p.y - 4, [R.W[3], R.G[3]], 10, 50); floatText(p.x, p.y - 22, 'SQUISH', R.G[3]); },
};
export const HAZARD_FX = { BOOM, DEFUSE };
onFx('hazard', (ev, view) => {
  const q = view.pos[ev.uid];
  const [fx, fy] = fieldPos(ev.x, ev.y);
  const p = q || { x: fx, y: fy, mid: fy - 6 };
  if (ev.kind === 'spawn') { puff(p.x, p.y, 3, R.S[2]); A.sfx('hzspawn'); return; }
  if (ev.kind === 'boom') { shake(2); A.sfx('hzboom'); (BOOM[ev.hid] || (q => { spark(q.x, q.y - 6, [R.O[3], R.G[3]], 16, 70); ring(q.x, q.y - 6, R.O[2], 0.4); }))(p); }
  if (ev.kind === 'defuse') { A.sfx('hzdefuse'); (DEFUSE[ev.hid] || (q => { spark(q.x, q.y - 6, [WHITE, R.G[3]], 10, 50); floatText(q.x, q.y - 22, 'DEFUSED', R.G[3]); }))(p); }
});
onFx('immune', (ev, view) => { const q = view.pos[ev.uid]; if (q && A.t - (FX.immT || 0) > 0.5) { FX.immT = A.t; floatText(q.x, q.top - 4, ev.why || 'IMMUNE', R.O[3], { life: 0.6, rise: 6, pop: 0 }); A.sfx('deny'); } });
onFx('reveal', (ev, view) => { const q = view.pos[ev.uid]; if (!q) return; shake(2); flash(R.R[2], 0.25); ring(q.x, q.mid, R.R[3], 0.4, 1.4); spark(q.x, q.mid, [WHITE, R.R[3], R.G[3]], 18, 80); floatText(q.x, q.top - 8, ev.ambush ? 'AMBUSH!' : 'MIMIC!', R.R[3], { scale: 2, life: 0.9 }); A.sfx('reveal'); });
onFx('empower', (ev, view) => { const q = view.pos[ev.uid]; if (q) { ring(q.x, q.mid, R.O[2], 0.4); spark(q.x, q.mid, [R.O[3], R.G[3]], 10, 40, { up: 30 }); floatText(q.x, q.top - 6, 'x2 DMG', R.O[3]); A.sfx('buff'); } });
onFx('special', (ev, view) => { A.sfx('warn'); });
onFx('bomb', (ev, view) => { const [x, y] = fieldPos(ev.x, ev.y); ring(x, y - 8, R.O[3], 0.4, 2); ring(x, y - 8, R.G[3], 0.3, 1.2); spark(x, y - 8, [R.O[3], R.G[3], WHITE, R.R[2]], 26, 110); shake(2); A.sfx('hzboom'); });
onFx('broodburst', (ev) => { const [x, y] = fieldPos(ev.x, ev.y); spark(x, y - 8, [R.V[3], R.W[3], R.T[3]], 22, 80); ring(x, y - 8, R.V[2], 0.5); });
onFx('katana', (ev, view) => { const q = view.pos[ev.uid]; if (q) { FX.slashes.push({ x: q.x, y: q.mid, r: Math.max(8, q.w * 0.6), a: -0.9 + ev.i * 0.9, life: 0.14, max: 0.14, c: R.W[3] }); A.sfx('whoosh'); } });

// ---------------------------------------------------------------- SFX
registerSfx('hzspawn', () => { tone(300, 500, 0.08, 'triangle', 0.1); noise(0.05, 0.1, 1500); });
registerSfx('hzboom', () => { noise(0.3, 0.35, 200); tone(120, 40, 0.3, 'sawtooth', 0.22); });
registerSfx('hzdefuse', () => { arp([880, 1320], 0.04, 'square', 0.1, 0.08); noise(0.05, 0.12, 3000); });
registerSfx('reveal', () => { noise(0.1, 0.35, 400); tone(900, 200, 0.25, 'sawtooth', 0.22); tone(150, 80, 0.2, 'square', 0.2, 0.05); });
registerSfx('buff', () => arp([440, 554, 659], 0.05, 'sawtooth', 0.1, 0.12));
registerSfx('spore', () => { noise(0.25, 0.12, 900); tone(500, 300, 0.2, 'sine', 0.08); });
registerSfx('skitter', () => { for (let i = 0; i < 5; i++) noise(0.025, 0.07, 3500, i * 0.045); });
registerSfx('rattle', () => { for (let i = 0; i < 4; i++) { noise(0.03, 0.12, 2000, i * 0.05); tone(700 - i * 60, 500, 0.03, 'square', 0.05, i * 0.05); } });
registerSfx('wail', () => { tone(500, 900, 0.5, 'sine', 0.1); tone(520, 940, 0.5, 'sine', 0.06, 0.05); });
registerSfx('caw', () => { tone(700, 400, 0.12, 'sawtooth', 0.1); tone(650, 380, 0.12, 'sawtooth', 0.08, 0.14); });
registerSfx('clank', () => { tone(1200, 800, 0.05, 'square', 0.1); noise(0.08, 0.2, 2500); tone(300, 200, 0.1, 'square', 0.08, 0.04); });
registerSfx('fuse', () => noise(0.25, 0.06, 4000));
registerSfx('rockfall', () => { noise(0.4, 0.35, 120); tone(90, 40, 0.4, 'sawtooth', 0.2); });
registerSfx('buzz', () => { tone(220, 230, 0.2, 'sawtooth', 0.06); tone(224, 234, 0.2, 'sawtooth', 0.05); });
registerSfx('hoot', () => { tone(330, 300, 0.2, 'sine', 0.12); tone(330, 280, 0.25, 'sine', 0.1, 0.25); });
registerSfx('curse', () => { tone(80, 160, 0.5, 'sawtooth', 0.16); tone(85, 170, 0.5, 'square', 0.08, 0.04); noise(0.3, 0.1, 300); });
registerSfx('gulp', () => { tone(200, 500, 0.1, 'sine', 0.15); tone(500, 200, 0.1, 'sine', 0.12, 0.1); });
registerSfx('revive', () => { arp([196, 247, 294, 392, 523], 0.09, 'sawtooth', 0.14, 0.25); noise(0.5, 0.15, 300); });
registerSfx('soul', () => { tone(1500, 2200, 0.18, 'sine', 0.1); noise(0.06, 0.1, 4000); });
registerSfx('growl', () => { tone(90, 60, 0.35, 'sawtooth', 0.2); noise(0.3, 0.12, 200); });
registerSfx('chime', () => arp([988, 1319, 1568], 0.06, 'triangle', 0.1, 0.2));
registerSfx('jester', () => arp([784, 988, 784, 1175], 0.06, 'square', 0.1, 0.1));

// ---------------------------------------------------------------- shared entrances
// rappel: drops down a silk thread; sprout: pushes up out of the ground; rise: crawls up from the floor (skeletons)
ENTRANCES.rappel = (e, k, o) => {
  const kk = k < 0.6 ? 1 - ((o.feet + 20) / (o.feet + 20)) * 0 : 1;
  const fall = k < 0.65 ? (1 - Math.pow(k / 0.65, 0.6)) : 0;
  if (k < 0.65 && A.ctx) { A.ctx.fillStyle = R.W[2]; A.ctx.fillRect(Math.round(o.x), 0, 1, Math.round(o.feet - o.h + (-(o.feet + 6) * fall))); }
  if (k > 0.65 && !e._r) { e._r = 1; puff(o.x, o.feet, 3, R.T[1]); A.sfx('skitter'); }
  const b = k > 0.65 ? Math.exp(-(k - 0.65) * 12) * Math.cos((k - 0.65) * 40) * 0.2 : 0;
  return { dy: -Math.round((o.feet + 6) * fall), sx: 1 + b, sy: 1 - b };
};
ENTRANCES.sprout = (e, k, o) => {
  if (!e._s) { e._s = 1; A.sfx('spore'); puff(o.x, o.feet, 5, R.T[2]); }
  if (Math.random() < 0.3) spark(o.x + rnd(-8, 8), o.feet - 2, [R.T[3], R.V[3]], 1, 14, { up: 20, g: -10 });
  const kk = 1 - Math.pow(1 - k, 3), over = k > 0.7 ? Math.sin((k - 0.7) / 0.3 * Math.PI) * 0.15 : 0;
  return { dy: Math.round((1 - kk) * o.h), sx: 1 - over * 0.3, sy: kk * (1 + over) };
};
ENTRANCES.rise = (e, k, o) => {
  if (!e._s) { e._s = 1; A.sfx('rattle'); }
  if (Math.random() < 0.35) puff(o.x + rnd(-5, 5), o.feet, 1, R.S[2]);
  const kk = 1 - Math.pow(1 - k, 2);
  return { dy: Math.round((1 - kk) * o.h * 0.9) + (k < 0.8 ? Math.round(Math.sin(k * 40) * 1) : 0), sy: Math.max(0.2, kk) };
};
ENTRANCES.clank = (e, k, o) => {
  if (!e._s) { e._s = 1; A.sfx('clank'); }
  const s = o.x < o.W / 2 ? -1 : 1, from = s < 0 ? -o.x - o.w : o.W - o.x + o.w;
  if (Math.random() < 0.3) spark(o.x + from * (1 - k), o.feet - 2, [R.G[3], R.S[3]], 1, 30);
  return { dx: Math.round(from * (1 - (1 - Math.pow(1 - k, 2)))), dy: -(Math.floor(k * 14) % 2) };
};
ENTRANCES.minecart = ENTRANCES.clank;

import './demo.js';
