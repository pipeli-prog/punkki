// Biome 1 death bursts on top of the generic pixel shatter.
import { RAMPS, WHITE } from '../../gfx/palette.js';
import { A } from '../../ui/kit.js';
import { FX, registerDeath, puff, ring, spark, rnd, pick } from '../../ui/fx.js';

const R = RAMPS;
const DEATH = {
  slime: p => { for (let i = 0; i < 12; i++) FX.parts.push({ x: p.x + rnd(-6, 6), y: p.mid, vx: rnd(-60, 60), vy: rnd(-90, -30), g: 240, life: rnd(0.5, 0.9), max: 0, c: pick([R.T[3], R.T[2], R.T[1]]), s: 2, floor: p.y + rnd(-2, 4), bounce: true }); FX.decals.push({ x: p.x, y: p.y, w: 10, c: R.T[1], life: 2.5, max: 2.5 }); A.sfx('splat'); },
  slimelet: p => { FX.decals.push({ x: p.x, y: p.y, w: 6, c: R.T[1], life: 1.5, max: 1.5 }); },
  bat: p => { for (let i = 0; i < 6; i++) FX.parts.push({ x: p.x + rnd(-8, 8), y: p.mid, vx: rnd(-30, 30), vy: rnd(-40, -10), g: 30, life: rnd(0.8, 1.3), max: 0, c: pick([R.V[1], R.V[2]]), s: 2, sway: rnd(2, 4) }); },
  wisp: p => { for (let i = 0; i < 14; i++) { const a = i / 14 * 6.28; FX.parts.push({ x: p.x, y: p.mid, vx: Math.cos(a) * 30, vy: Math.sin(a) * 30 - 20, g: -20, life: rnd(0.5, 0.8), max: 0, c: pick([R.B[3], WHITE, R.B[2]]), s: 1 }); } ring(p.x, p.mid, R.B[3], 0.35); },
  rat: p => puff(p.x, p.y, 3, R.F[2]),
  ant: p => spark(p.x, p.mid, [R.R[2], R.R[1]], 6, 40),
};
for (const [k, fn] of Object.entries(DEATH)) registerDeath(k, fn);
