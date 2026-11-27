// Void Rift ambience: twinkling stars, drifting debris, shooting stars, violet motes rising off the void glass.
import { RAMPS } from '../../gfx/palette.js';
import { AMBIENT } from '../../ui/ambient.js';
import { LIGHTS, bands } from '../../gfx/bg.js';

const R = RAMPS, rnd = (a, b) => a + Math.random() * (b - a);

AMBIENT.rift = (ctx, dt, t, W, L, s) => {
  if (!s.tw) s.tw = Array.from({ length: 28 }, () => ({ x: rnd(0, W), y: rnd(0, L.FLOOR - 4), ph: rnd(0, 6) }));
  for (const p of s.tw) {
    const k = Math.sin(t * 2.2 + p.ph);
    if (k > 0.2) { ctx.fillStyle = '#f4efe6'; ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1); }
    if (k > 0.85) { ctx.fillStyle = R.B[3]; ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y), 3, 1); ctx.fillRect(Math.round(p.x), Math.round(p.y) - 1, 1, 3); }
  }
  s.shT = (s.shT ?? 3) - dt;
  if (s.shT <= 0) { s.shT = rnd(5, 10); s.sh = { x: rnd(W * 0.3, W), y: rnd(2, L.FLOOR * 0.4), life: 0.6 }; }
  if (s.sh) {
    s.sh.life -= dt; s.sh.x -= 120 * dt; s.sh.y += 45 * dt;
    for (let i = 0; i < 6; i++) { ctx.globalAlpha = 1 - i / 6; ctx.fillStyle = i ? R.B[3] : '#f4efe6'; ctx.fillRect(Math.round(s.sh.x + i * 2.6), Math.round(s.sh.y - i * 1), 1, 1); }
    ctx.globalAlpha = 1; if (s.sh.life <= 0) s.sh = null;
  }
  if (!s.m) s.m = Array.from({ length: 22 }, () => ({ x: rnd(0, W), y: rnd(L.FLOOR, L.PANEL), v: rnd(5, 14), ph: rnd(0, 6) }));
  for (const m of s.m) {
    m.y -= m.v * dt; m.x += Math.sin(t + m.ph) * 3 * dt;
    if (m.y < L.FLOOR - 20) { m.y = L.PANEL + 2; m.x = rnd(0, W); }
    ctx.globalAlpha = 0.5 + Math.sin(t * 3 + m.ph) * 0.3; ctx.fillStyle = R.V[3]; ctx.fillRect(Math.round(m.x), Math.round(m.y), 1, 1);
  }
  ctx.globalAlpha = 1;
  // debris
  if (!s.db) s.db = Array.from({ length: 5 }, () => ({ x: rnd(0, W), y: rnd(10, L.FLOOR - 10), v: rnd(2, 6), r: rnd(0, 6) }));
  for (const d of s.db) { d.x += d.v * dt; if (d.x > W + 4) d.x = -4; ctx.fillStyle = R.S[2]; ctx.fillRect(Math.round(d.x), Math.round(d.y + Math.sin(t + d.r)), 2, 2); ctx.fillStyle = R.S[3]; ctx.fillRect(Math.round(d.x), Math.round(d.y + Math.sin(t + d.r)), 1, 1); }
  ctx.globalAlpha = 0.04 + Math.sin(t * 0.9) * 0.025; ctx.fillStyle = R.V[2]; ctx.fillRect(0, 0, W, L.PANEL); ctx.globalAlpha = 1;
};
LIGHTS.riftlight = (ctx, W, L, t, boost = 0) => {
  const ty = Math.round(L.FLOOR * 0.6);
  [Math.round(W * 0.12), Math.round(W * 0.88)].forEach((tx, i) => {
    const y = ty - 8 + Math.round(Math.sin(t * 1.6 + i * 2) * 3);
    bands(ctx, tx, y, 32 + boost * 20, R.V[2], 4, 0.06 + boost * 0.05);
    bands(ctx, tx, y, 10 + boost * 8, R.B[3], 2, 0.12 + boost * 0.05);
    ctx.fillStyle = R.V[1]; ctx.fillRect(tx - 2, y - 4, 5, 9); ctx.fillStyle = R.V[3]; ctx.fillRect(tx - 1, y - 6, 3, 13); ctx.fillStyle = '#f4efe6'; ctx.fillRect(tx, y - 4, 1, 5);
  });
};
