// Frozen Depths ambience: two layers of snowfall with wind gusts, sparkles on the ice, breath of cold.
import { RAMPS } from '../../gfx/palette.js';
import { AMBIENT } from '../../ui/ambient.js';
import { LIGHTS } from '../../gfx/bg.js';
import { bands } from '../../gfx/bg.js';

const R = RAMPS, rnd = (a, b) => a + Math.random() * (b - a);

AMBIENT.frozen = (ctx, dt, t, W, L, s) => {
  if (!s.flakes) s.flakes = Array.from({ length: 46 }, (_, i) => ({ x: rnd(0, W), y: rnd(0, L.PANEL), z: i % 3 === 0 ? 2 : 1, ph: rnd(0, 6) }));
  const gust = Math.max(0, Math.sin(t * 0.35) * 0.6 + Math.sin(t * 0.9) * 0.4);
  for (const f of s.flakes) {
    f.y += (9 + f.z * 7) * dt; f.x += (Math.sin(t * 0.8 + f.ph) * 4 + gust * 22 * f.z) * dt;
    if (f.y > L.PANEL - 4) { f.y = -2; f.x = rnd(0, W); }
    if (f.x > W) f.x -= W; if (f.x < 0) f.x += W;
    ctx.globalAlpha = f.z === 2 ? 0.9 : 0.55;
    ctx.fillStyle = R.W[3];
    ctx.fillRect(Math.round(f.x), Math.round(f.y), f.z, f.z);
  }
  ctx.globalAlpha = 1;
  // ice sparkles
  s.spT = (s.spT ?? 0.4) - dt;
  if (s.spT <= 0) { s.spT = rnd(0.2, 0.6); (s.sp ||= []).push({ x: rnd(8, W - 8), y: rnd(L.FLOOR - 40, L.PANEL - 8), life: 0.5 }); }
  for (const p of s.sp || []) {
    p.life -= dt;
    const k = p.life / 0.5;
    ctx.fillStyle = R.W[3]; ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
    if (k > 0.5) { ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y), 3, 1); ctx.fillRect(Math.round(p.x), Math.round(p.y) - 1, 1, 3); }
  }
  if (s.sp) s.sp = s.sp.filter(p => p.life > 0);
  // cold breathing light from the aurora
  ctx.globalAlpha = 0.04 + Math.sin(t * 0.7) * 0.02; ctx.fillStyle = R.T[3]; ctx.fillRect(0, 0, W, L.FLOOR * 0.5); ctx.globalAlpha = 1;
};
// lights: pale lanterns of cold fire instead of torches
LIGHTS.frostlight = (ctx, W, L, t, boost = 0) => {
  const ty = Math.round(L.FLOOR * 0.62);
  [Math.round(W * 0.12), Math.round(W * 0.88)].forEach((tx, i) => {
    const f = Math.sin(t * 4 + i * 2) * 0.5;
    bands(ctx, tx, ty - 6, 36 + Math.round(f * 2) + boost * 20, R.B[2], 4, 0.06 + boost * 0.05);
    bands(ctx, tx, ty - 6, 12 + Math.round(f) + boost * 8, R.T[3], 2, 0.1 + boost * 0.05);
    ctx.fillStyle = R.B[0]; ctx.fillRect(tx - 1, ty - 4, 3, 8); ctx.fillStyle = R.W[2]; ctx.fillRect(tx - 1, ty - 4, 3, 1);
    ctx.fillStyle = Math.floor(t * 6 + i) % 2 ? R.T[3] : R.B[3]; ctx.fillRect(tx - 1, ty - 8, 3, 4); ctx.fillStyle = R.W[3]; ctx.fillRect(tx, ty - 7, 1, 2);
  });
};
