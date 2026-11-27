// Bone Crypt ambience: rolling ground fog (two layers), drifting wisps of dust, a flickering cold-blue breath, rare falling bone dust.
import { RAMPS, INK } from '../../gfx/palette.js';
import { AMBIENT } from '../../ui/ambient.js';

const R = RAMPS;
const rnd = (a, b) => a + Math.random() * (b - a);

AMBIENT.crypt = (ctx, dt, t, W, L, s) => {
  // fog: wide dithered bands rolling slowly along the floor (cheap: 2 layers x few strips)
  for (let layer = 0; layer < 2; layer++) {
    const y0 = L.FLOOR + 4 + layer * 22, sp = layer ? 5 : 3, col = layer ? R.S[3] : R.B[1];
    for (let i = 0; i < 7; i++) {
      const w = 36 + (i * 13) % 24, x = ((i * 61 + t * sp * (layer ? -1 : 1)) % (W + 80) + (W + 80)) % (W + 80) - 40;
      const y = y0 + Math.sin(t * 0.4 + i * 1.7) * 3 + (i % 3) * 4;
      ctx.fillStyle = col;
      for (let k = 0; k < 4; k++) { ctx.globalAlpha = 0.07 * (4 - k) * (layer ? 0.9 : 1.1); ctx.fillRect(Math.round(x + k * 3), Math.round(y + k), w - k * 6, 2); }
    }
  }
  ctx.globalAlpha = 1;
  // dust motes in the candle glow
  if (!s.m) s.m = Array.from({ length: 12 }, () => ({ x: rnd(0, W), y: rnd(10, L.PANEL - 10), ph: rnd(0, 6) }));
  for (const m of s.m) {
    m.x += Math.sin(t * 0.3 + m.ph) * dt * 3; m.y -= dt * (1 + Math.sin(m.ph) * 0.5);
    if (m.y < 4) { m.y = L.PANEL - 8; m.x = rnd(0, W); }
    ctx.globalAlpha = 0.35 + 0.3 * Math.sin(t * 1.5 + m.ph); ctx.fillStyle = R.W[2]; ctx.fillRect(Math.round(m.x), Math.round(m.y), 1, 1);
  }
  ctx.globalAlpha = 1;
  // an occasional cold gust: every candle in the room dips for a moment (handled by LIGHTS.crypt through s.gust)
  s.gustT = (s.gustT ?? 6) - dt;
  if (s.gustT <= 0) { s.gustT = rnd(7, 13); s.gust = 0.6; globalThis.__cryptGust = t; }
  if (s.gust > 0) { s.gust -= dt; ctx.globalAlpha = Math.min(0.12, s.gust * 0.2); ctx.fillStyle = INK; ctx.fillRect(0, 0, W, L.PANEL); ctx.globalAlpha = 1; }
};
