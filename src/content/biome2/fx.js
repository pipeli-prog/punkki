// Biome 2 death bursts on top of the generic pixel shatter.
import { RAMPS, WHITE } from '../../gfx/palette.js';
import { FX, registerDeath, puff, ring, spark, rnd, pick } from '../../ui/fx.js';

const R = RAMPS;
const spores = (p, cols, n = 14) => { for (let i = 0; i < n; i++) FX.parts.push({ x: p.x + rnd(-8, 8), y: p.mid, vx: rnd(-25, 25), vy: rnd(-40, -10), g: -10, life: rnd(0.7, 1.3), max: 0, c: pick(cols), s: 2, sway: rnd(2, 4) }); };
const DEATH = {
  spider: p => { puff(p.x, p.y, 3, R.V[1]); FX.decals.push({ x: p.x, y: p.y, w: 8, c: R.T[1], life: 1.5, max: 1.5 }); },
  spiderling: p => puff(p.x, p.y, 1, R.V[1]),
  sporepuff: p => { spores(p, [R.T[3], R.B[3], R.V[3]], 18); ring(p.x, p.mid, R.T[2], 0.5); },
  mimic: p => { spark(p.x, p.mid, [R.G[3], R.G[2], WHITE], 24, 100, { up: 40 }); ring(p.x, p.mid, R.G[3], 0.5, 1.4); },
  druid: p => spores(p, [R.M[3], R.M[2], R.G[3]], 12),
  bee: p => spark(p.x, p.mid, [R.G[3], R.G[2], R.S[1]], 8, 50),
  sporeshroom: p => { spores(p, [R.V[3], R.T[3], WHITE, R.B[3]], 40); ring(p.x, p.mid, R.V[2], 0.8, 2); },
  broodmother: p => { spark(p.x, p.mid, [R.V[3], R.V[2], R.W[3], R.R[2]], 36, 120); ring(p.x, p.mid, R.V[2], 0.8, 2); },
};
for (const [k, fn] of Object.entries(DEATH)) registerDeath(k, fn);
