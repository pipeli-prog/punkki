// Sunken Temple ambience: rising bubbles (wobble, pop at the top), drifting plankton, slow fish silhouettes, glow orbs.
import { RAMPS } from '../../gfx/palette.js';
import { AMBIENT } from '../../ui/ambient.js';
import { LIGHTS, bands } from '../../gfx/bg.js';

const R = RAMPS, rnd = (a, b) => a + Math.random() * (b - a);

AMBIENT.sunken = (ctx, dt, t, W, L, s) => {
  s.bT = (s.bT ?? 0) - dt;
  if (s.bT <= 0) { s.bT = rnd(0.15, 0.5); (s.bub ||= []).push({ x: rnd(6, W - 6), y: rnd(L.PANEL - 30, L.PANEL - 4), r: Math.random() < 0.3 ? 2 : 1, ph: rnd(0, 6), v: rnd(10, 26) }); }
  for (const b of s.bub || []) {
    b.y -= b.v * dt; b.x += Math.sin(t * 2 + b.ph) * 4 * dt;
    ctx.fillStyle = R.B[3]; ctx.globalAlpha = 0.8;
    if (b.r === 2) { ctx.fillRect(Math.round(b.x) - 1, Math.round(b.y), 4, 1); ctx.fillRect(Math.round(b.x) - 1, Math.round(b.y) + 3, 4, 1); ctx.fillRect(Math.round(b.x) - 2, Math.round(b.y) + 1, 1, 2); ctx.fillRect(Math.round(b.x) + 3, Math.round(b.y) + 1, 1, 2); ctx.fillStyle = '#f4efe6'; ctx.fillRect(Math.round(b.x), Math.round(b.y) + 1, 1, 1); }
    else { ctx.fillRect(Math.round(b.x), Math.round(b.y), 2, 2); ctx.fillStyle = '#f4efe6'; ctx.fillRect(Math.round(b.x), Math.round(b.y), 1, 1); }
    ctx.globalAlpha = 1;
    if (b.y < 4) b.dead = true;
  }
  if (s.bub) s.bub = s.bub.filter(b => !b.dead);
  // plankton
  if (!s.pl) s.pl = Array.from({ length: 22 }, () => ({ x: rnd(0, W), y: rnd(8, L.PANEL - 8), ph: rnd(0, 6) }));
  for (const p of s.pl) {
    p.x += Math.sin(t * 0.5 + p.ph) * 3 * dt + 2 * dt; p.y += Math.cos(t * 0.4 + p.ph) * 2 * dt;
    if (p.x > W) p.x = 0;
    if (Math.floor(t * 2 + p.ph) % 3 === 0) continue;
    ctx.globalAlpha = 0.5; ctx.fillStyle = R.T[3]; ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
  }
  ctx.globalAlpha = 1;
  // a slow fish silhouette far away
  s.fT = (s.fT ?? 4) - dt;
  if (s.fT <= 0) { s.fT = rnd(9, 16); s.fish = { x: -10, y: rnd(20, L.FLOOR - 20), dir: 1 }; if (Math.random() < 0.5) { s.fish.x = W + 10; s.fish.dir = -1; } }
  const f = s.fish;
  if (f) {
    f.x += f.dir * 12 * dt; ctx.fillStyle = R.B[0]; ctx.globalAlpha = 0.7;
    const fx = Math.round(f.x), fy = Math.round(f.y + Math.sin(t * 3) * 1);
    ctx.fillRect(fx - 4, fy, 9, 2); ctx.fillRect(fx - 2, fy - 1, 5, 4); ctx.fillRect(fx - 4 * f.dir - (f.dir > 0 ? 3 : -1), fy - 1, 3, 4);
    ctx.globalAlpha = 1;
    if (f.x < -20 || f.x > W + 20) s.fish = null;
  }
  // caustic shimmer
  ctx.globalAlpha = 0.04 + Math.sin(t * 1.3) * 0.02; ctx.fillStyle = R.T[3]; ctx.fillRect(0, 0, W, L.FLOOR * 0.7); ctx.globalAlpha = 1;
};
LIGHTS.tideglow = (ctx, W, L, t, boost = 0) => {
  const ty = Math.round(L.FLOOR * 0.55);
  [Math.round(W * 0.12), Math.round(W * 0.88)].forEach((tx, i) => {
    const f = Math.sin(t * 2.5 + i * 2);
    bands(ctx, tx, ty - 4, 34 + Math.round(f * 2) + boost * 20, R.T[2], 4, 0.06 + boost * 0.04);
    bands(ctx, tx, ty - 4, 11 + boost * 8, R.T[3], 2, 0.12 + boost * 0.05);
    const y = ty - 6 + Math.round(f * 2);
    ctx.fillStyle = R.B[1]; ctx.fillRect(tx - 2, y, 5, 4); ctx.fillStyle = R.T[3]; ctx.fillRect(tx - 1, y + 1, 3, 2); ctx.fillStyle = '#f4efe6'; ctx.fillRect(tx, y + 1, 1, 1);
    ctx.fillStyle = R.B[2]; for (let k = 0; k < 3; k++) ctx.fillRect(tx - 2 + k * 2, y + 4, 1, 3 + ((Math.floor(t * 3) + k) % 2));
  });
};
