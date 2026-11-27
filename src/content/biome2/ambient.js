// Fungal Grotto ambience: drifting glow spores (two depths, twinkling), the odd big spore puff, slow dripping.
import { RAMPS } from '../../gfx/palette.js';
import { AMBIENT } from '../../ui/ambient.js';

const R = RAMPS;
const rnd = (a, b) => a + Math.random() * (b - a);

AMBIENT.grotto = (ctx, dt, t, W, L, s) => {
  if (!s.sp) s.sp = Array.from({ length: 26 }, (_, i) => ({ x: rnd(0, W), y: rnd(6, L.PANEL - 6), z: i % 3 ? 1 : 2, ph: rnd(0, 6), c: [R.T[3], R.V[3], R.B[3]][i % 3] }));
  for (const m of s.sp) {
    m.x += Math.sin(t * 0.5 + m.ph) * dt * 4 * m.z; m.y -= (0.7 + Math.sin(t * 0.7 + m.ph) * 0.5) * dt * 4 * m.z;
    if (m.y < 2) { m.y = L.PANEL - 6; m.x = rnd(0, W); }
    if (m.x < 0) m.x += W; if (m.x > W) m.x -= W;
    const tw = 0.4 + 0.6 * Math.max(0, Math.sin(t * 2.2 + m.ph * 3));
    ctx.globalAlpha = (m.z === 2 ? 0.8 : 0.4) * tw;
    ctx.fillStyle = m.c; ctx.fillRect(Math.round(m.x), Math.round(m.y), m.z === 2 ? 2 : 1, m.z === 2 ? 2 : 1);
  }
  ctx.globalAlpha = 1;
  // a lazy big spore puffs out of the floor now and then
  s.puffT = (s.puffT ?? 3) - dt;
  if (s.puffT <= 0) { s.puffT = rnd(4, 8); (s.puffs ||= []).push({ x: rnd(16, W - 16), y: L.FLOOR + rnd(8, L.PANEL - L.FLOOR - 14), t: 0, c: Math.random() < 0.5 ? R.T[2] : R.V[2] }); }
  for (const p of s.puffs || []) {
    p.t += dt;
    const k = p.t / 2.4;
    ctx.globalAlpha = 0.5 * (1 - k);
    ctx.fillStyle = p.c;
    for (let i = 0; i < 6; i++) { const a = i * 1.05 + p.t; ctx.fillRect(Math.round(p.x + Math.cos(a) * (2 + k * 7)), Math.round(p.y - k * 22 + Math.sin(a) * (1 + k * 3)), 2, 2); }
  }
  ctx.globalAlpha = 1;
  if (s.puffs) s.puffs = s.puffs.filter(p => p.t < 2.4);
};
