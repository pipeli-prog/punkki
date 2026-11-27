// Infernal Forge ambience: rising embers, lava glow pulses, hammer-sparks off the anvils, heat shimmer.
import { RAMPS } from '../../gfx/palette.js';
import { AMBIENT } from '../../ui/ambient.js';
import { FX } from '../../ui/fx.js';

const R = RAMPS, rnd = (a, b) => a + Math.random() * (b - a);

AMBIENT.forge = (ctx, dt, t, W, L, s) => {
  if (!s.em) s.em = Array.from({ length: 34 }, () => ({ x: rnd(0, W), y: rnd(0, L.PANEL), v: rnd(8, 26), ph: rnd(0, 6), z: Math.random() < 0.3 ? 2 : 1 }));
  for (const e of s.em) {
    e.y -= e.v * dt; e.x += Math.sin(t * 1.5 + e.ph) * 5 * dt;
    if (e.y < -2) { e.y = L.PANEL + 2; e.x = rnd(0, W); }
    const flick = Math.floor(t * 8 + e.ph * 3) % 4;
    ctx.fillStyle = flick === 0 ? R.G[3] : flick === 1 ? R.O[3] : R.O[2];
    ctx.globalAlpha = e.y < 30 ? Math.max(0, e.y / 30) : 0.9;
    ctx.fillRect(Math.round(e.x), Math.round(e.y), e.z, e.z);
  }
  ctx.globalAlpha = 1;
  // lava pulse along the channel
  const ly = L.FLOOR - 4;
  for (let x = 0; x < W; x += 3) { const k = Math.sin(x * 0.25 - t * 2.5); if (k > 0.7) { ctx.fillStyle = R.G[3]; ctx.fillRect(x, ly + 1, 2, 1); } }
  ctx.globalAlpha = 0.07 + Math.sin(t * 2) * 0.03; ctx.fillStyle = R.O[2]; ctx.fillRect(0, L.FLOOR - 24, W, 24); ctx.globalAlpha = 1;
  // lava bubbles pop
  s.bT = (s.bT ?? 1) - dt;
  if (s.bT <= 0) { s.bT = rnd(0.5, 1.6); const x = rnd(8, W - 8); for (let i = 0; i < 4; i++) FX.parts.push({ x, y: ly + 1, vx: rnd(-14, 14), vy: rnd(-40, -18), g: 120, life: 0.5, max: 0, c: R.O[3], s: 1 }); }
  // hammer sparks off the alcoves
  s.hT = (s.hT ?? 2) - dt;
  if (s.hT <= 0) { s.hT = rnd(1.2, 2.6); const x = Math.random() < 0.5 ? W * 0.17 : W * 0.83; for (let i = 0; i < 6; i++) FX.parts.push({ x, y: L.FLOOR - 16, vx: rnd(-40, 40), vy: rnd(-50, -10), g: 140, life: rnd(0.3, 0.6), max: 0, c: R.G[3], s: 1 }); }
  // heat breathing
  ctx.globalAlpha = 0.04 + Math.sin(t * 3) * 0.02; ctx.fillStyle = R.R[1]; ctx.fillRect(0, 0, W, L.PANEL); ctx.globalAlpha = 1;
};
