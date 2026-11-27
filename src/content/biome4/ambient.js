// Goblin Mines ambience: falling rock dust, twinkling crystal sparks, an occasional pebble clatter and a far rumble flicker.
import { RAMPS, INK } from '../../gfx/palette.js';
import { A } from '../../ui/kit.js';
import { FX } from '../../ui/fx.js';
import { AMBIENT } from '../../ui/ambient.js';

const R = RAMPS;
const rnd = (a, b) => a + Math.random() * (b - a);

AMBIENT.mines = (ctx, dt, t, W, L, s) => {
  // dust falling straight down from the beams
  if (!s.d) s.d = Array.from({ length: 16 }, () => ({ x: rnd(0, W), y: rnd(8, L.PANEL), v: rnd(4, 10), ph: rnd(0, 6) }));
  for (const d of s.d) {
    d.y += d.v * dt; d.x += Math.sin(t + d.ph) * dt * 1.5;
    if (d.y > L.PANEL - 4) { d.y = 10; d.x = rnd(0, W); }
    ctx.globalAlpha = 0.3 + 0.2 * Math.sin(t * 2 + d.ph); ctx.fillStyle = R.F[3]; ctx.fillRect(Math.round(d.x), Math.round(d.y), 1, 1);
  }
  ctx.globalAlpha = 1;
  // crystal twinkles
  s.twT = (s.twT ?? 0.4) - dt;
  if (s.twT <= 0) { s.twT = rnd(0.25, 0.7); (s.tw ||= []).push({ x: Math.round(rnd(8, W - 8)), y: Math.round(rnd(L.FLOOR * 0.3, L.FLOOR * 0.8)), t: 0, c: [R.B[3], R.V[3], R.T[3]][Math.floor(Math.random() * 3)] }); }
  for (const w of s.tw || []) {
    w.t += dt; const k = w.t / 0.5;
    ctx.fillStyle = w.c; ctx.globalAlpha = 1 - k;
    ctx.fillRect(w.x, w.y, 1, 1); if (k > 0.2 && k < 0.7) { ctx.fillRect(w.x - 1, w.y, 3, 1); ctx.fillRect(w.x, w.y - 1, 1, 3); }
  }
  ctx.globalAlpha = 1;
  if (s.tw) s.tw = s.tw.filter(w => w.t < 0.5);
  // pebbles clatter down now and then
  s.pebT = (s.pebT ?? 4) - dt;
  if (s.pebT <= 0) { s.pebT = rnd(5, 10); for (let i = 0; i < 3; i++) (s.pebs ||= []).push({ x: rnd(20, W - 20), y: 13, vy: 0, floor: L.FLOOR + rnd(6, L.PANEL - L.FLOOR - 14), b: 0, life: 2.2, d: i * 0.1 }); }
  for (const p of s.pebs || []) {
    if ((p.d -= dt) > 0) continue;
    p.life -= dt; p.vy += 300 * dt; p.y += p.vy * dt;
    if (p.y > p.floor) { p.y = p.floor; p.vy *= -0.35; if (p.b++ < 2) A.sfx('pebble'); }
    ctx.fillStyle = INK; ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 1, 3, 3); ctx.fillStyle = R.F[3]; ctx.fillRect(Math.round(p.x), Math.round(p.y) - 1, 1, 1);
  }
  if (s.pebs) s.pebs = s.pebs.filter(p => p.life > 0);
};
