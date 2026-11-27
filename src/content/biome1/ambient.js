// Mossy Cellar ambience: drifting dust (two depths), drips from the moss, falling pebbles, torch-light flicker.
import { RAMPS, INK } from '../../gfx/palette.js';
import { A } from '../../ui/kit.js';
import { FX } from '../../ui/fx.js';
import { AMBIENT } from '../../ui/ambient.js';

const R = RAMPS;
const rnd = (a, b) => a + Math.random() * (b - a);

AMBIENT.cellar = (ctx, dt, t, W, L, s) => {
  // dust motes (two depths: far ones slower and dimmer = a little parallax)
  if (!s.motes) s.motes = Array.from({ length: 18 }, (_, i) => ({ x: rnd(0, W), y: rnd(8, L.PANEL - 10), z: i % 3 ? 1 : 2, ph: rnd(0, 6) }));
  for (const m of s.motes) {
    m.x += Math.sin(t * 0.4 + m.ph) * dt * 3 * m.z; m.y += (Math.cos(t * 0.3 + m.ph) * 1.5 - 0.6) * dt * m.z;
    if (m.y < 4) m.y = L.PANEL - 8; if (m.x < 0) m.x += W; if (m.x > W) m.x -= W;
    const near = Math.min(Math.abs(m.x - W * 0.12), Math.abs(m.x - W * 0.88)) < 30;
    if (Math.floor(t * 2 + m.ph) % 3 === 0 && !near) continue;
    ctx.globalAlpha = (m.z === 2 ? 0.55 : 0.3) * (near ? 1.4 : 1);
    ctx.fillStyle = near ? R.G[3] : R.W[2];
    ctx.fillRect(Math.round(m.x), Math.round(m.y), 1, 1);
  }
  ctx.globalAlpha = 1;
  // water drips from the mossy ceiling
  s.dripT = (s.dripT ?? 1) - dt;
  if (s.dripT <= 0) { s.dripT = rnd(1.2, 2.8); (s.drips ||= []).push({ x: Math.round(rnd(12, W - 12)), y: rnd(3, 8), grow: 0, vy: 0, floor: L.FLOOR + rnd(4, L.PANEL - L.FLOOR - 16) }); }
  for (const d of s.drips || []) {
    if (d.grow < 0.5) { d.grow += dt; ctx.fillStyle = R.B[2]; ctx.fillRect(d.x, Math.round(d.y), 1, d.grow > 0.25 ? 2 : 1); continue; }
    d.vy += 260 * dt; d.y += d.vy * dt;
    ctx.fillStyle = R.B[3]; ctx.fillRect(d.x, Math.round(d.y), 1, 2);
    if (d.y >= d.floor) {
      d.done = true;
      for (const vx of [-18, 18, -8, 8]) FX.parts.push({ x: d.x, y: d.floor, vx, vy: rnd(-30, -15), g: 160, life: 0.25, max: 0, c: R.B[3], s: 1 });
    }
  }
  if (s.drips) s.drips = s.drips.filter(d => !d.done);
  // an occasional pebble falls and bounces
  s.pebT = (s.pebT ?? 5) - dt;
  if (s.pebT <= 0) { s.pebT = rnd(6, 11); const left = Math.random() < 0.5; (s.pebs ||= []).push({ x: left ? rnd(6, 40) : rnd(W - 40, W - 6), y: 6, vx: rnd(-10, 10), vy: 0, floor: L.FLOOR + rnd(6, 30), b: 0, life: 2.5 }); }
  for (const p of s.pebs || []) {
    p.life -= dt; p.vy += 300 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.y > p.floor) { p.y = p.floor; p.vy *= -0.4; p.vx *= 0.6; if (p.b++ < 2) A.sfx('pebble'); }
    ctx.fillStyle = INK; ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 1, 3, 3);
    ctx.fillStyle = R.S[3]; ctx.fillRect(Math.round(p.x), Math.round(p.y) - 1, 1, 1); ctx.fillStyle = R.S[2]; ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
  }
  if (s.pebs) s.pebs = s.pebs.filter(p => p.life > 0);
  // light flicker: the whole room breathes with the torches
  const f = Math.sin(t * 9) * 0.5 + Math.sin(t * 23) * 0.5;
  if (f < -0.4) { ctx.globalAlpha = 0.06; ctx.fillStyle = INK; ctx.fillRect(0, 0, W, L.PANEL); ctx.globalAlpha = 1; }
  };
