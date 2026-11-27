// Abyss ambience: ash and mixed motes of every biome (snow, bubbles, embers, stars) drifting wrongly, red eyes blinking, glitch flickers.
import { RAMPS } from '../../gfx/palette.js';
import { A } from '../../ui/kit.js';
import { AMBIENT } from '../../ui/ambient.js';
import { LIGHTS, bands } from '../../gfx/bg.js';

const R = RAMPS, rnd = (a, b) => a + Math.random() * (b - a);
const KINDS = [[R.W[3], -1, 8], [R.B[3], 1, -14], [R.O[3], 1, -16], [R.V[3], 0, 3]];

AMBIENT.abyss = (ctx, dt, t, W, L, s) => {
  if (!s.m) s.m = Array.from({ length: 50 }, (_, i) => ({ x: rnd(0, W), y: rnd(0, L.PANEL), k: KINDS[i % 4], ph: rnd(0, 6) }));
  for (const m of s.m) {
    m.y += m.k[2] * dt; m.x += Math.sin(t * 0.9 + m.ph) * 6 * dt;
    if (m.y < -3) m.y = L.PANEL + 2; if (m.y > L.PANEL + 3) m.y = -2; if (m.x < 0) m.x = W; if (m.x > W) m.x = 0;
    ctx.globalAlpha = 0.35 + Math.sin(t * 2 + m.ph) * 0.2; ctx.fillStyle = m.k[0]; ctx.fillRect(Math.round(m.x), Math.round(m.y), 1, 1);
  }
  ctx.globalAlpha = 1;
  s.eT = (s.eT ?? 2) - dt;
  if (s.eT <= 0) { s.eT = rnd(2.5, 6); s.eye = { x: rnd(10, W - 16), y: rnd(8, L.FLOOR - 12), life: 1.2 }; }
  if (s.eye) {
    s.eye.life -= dt; const k = s.eye.life > 0.9 || s.eye.life < 0.3 ? 1 : 2;
    ctx.fillStyle = R.R[2]; ctx.fillRect(Math.round(s.eye.x), Math.round(s.eye.y), 2, k); ctx.fillRect(Math.round(s.eye.x) + 4, Math.round(s.eye.y), 2, k);
    if (s.eye.life <= 0) s.eye = null;
  }
  // glitch tear
  s.gT = (s.gT ?? 4) - dt;
  if (s.gT <= 0) { s.gT = rnd(4, 9); s.glitch = 0.12; s.gy = rnd(0, L.PANEL); }
  if (s.glitch > 0) { s.glitch -= dt; ctx.globalAlpha = 0.25; ctx.fillStyle = R.V[2]; ctx.fillRect(0, s.gy, W, 2); ctx.fillStyle = R.R[2]; ctx.fillRect(4, s.gy + 3, W - 12, 1); ctx.globalAlpha = 1; }
  ctx.globalAlpha = 0.05 + Math.sin(t * 0.8) * 0.03; ctx.fillStyle = '#0b0910'; ctx.fillRect(0, 0, W, L.PANEL); ctx.globalAlpha = 1;
};
LIGHTS.abysslight = (ctx, W, L, t, boost = 0) => {
  const ty = Math.round(L.FLOOR * 0.62);
  [Math.round(W * 0.12), Math.round(W * 0.88)].forEach((tx, i) => {
    const f = Math.sin(t * 3 + i) * 0.5, y = ty - 6;
    bands(ctx, tx, y, 30 + Math.round(f * 3) + boost * 20, R.R[1], 4, 0.06 + boost * 0.05);
    bands(ctx, tx, y, 9 + boost * 8, R.V[3], 2, 0.12 + boost * 0.05);
    ctx.fillStyle = R.S[0]; ctx.fillRect(tx - 1, y - 2, 3, 9); ctx.fillStyle = Math.floor(t * 7 + i) % 3 ? R.V[2] : R.R[3]; ctx.fillRect(tx - 1, y - 6, 3, 4); ctx.fillStyle = '#f4efe6'; ctx.fillRect(tx, y - 5, 1, 2);
  });
};
