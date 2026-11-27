// Rift/Abyss boss A death bursts.
import { RAMPS, WHITE } from '../../gfx/palette.js';
import { FX, registerDeath, puff, ring, spark, rnd, pick } from '../../ui/fx.js';

const R = RAMPS;
const DEATH = {
  obelisk: p => { for (let i = 0; i < 24; i++) FX.parts.push({ x: p.x + rnd(-8, 8), y: p.mid + rnd(-12, 12), vx: rnd(-40, 40), vy: rnd(-70, -10), g: 80, life: rnd(0.6, 1.1), max: 0, c: pick([R.V[3], R.V[2], WHITE]), s: 2 }); ring(p.x, p.mid, R.V[2], 0.8, 2); },
  owl: p => { for (let i = 0; i < 26; i++) FX.parts.push({ x: p.x + rnd(-14, 14), y: p.mid + rnd(-10, 10), vx: rnd(-30, 30), vy: rnd(-30, 10), g: 30, life: rnd(0.8, 1.4), max: 0, c: pick([R.S[3], R.G[3], WHITE]), s: 2, sway: rnd(2, 5) }); },
  phantomking: p => { ring(p.x, p.mid, R.B[3], 0.9, 2); spark(p.x, p.mid, [R.B[3], R.V[3], WHITE], 40, 90, { up: 20, g: -20 }); },
  beehive: p => { for (let i = 0; i < 20; i++) FX.parts.push({ x: p.x + rnd(-10, 10), y: p.mid, vx: rnd(-60, 60), vy: rnd(-60, -10), g: 20, life: rnd(0.8, 1.4), max: 0, c: pick([R.G[3], R.G[2], R.S[0]]), s: 2, sway: rnd(3, 6) }); },
  orbman: p => { spark(p.x, p.mid, [R.T[3], R.B[3], R.R[3], R.V[3]], 34, 110); ring(p.x, p.mid, R.T[2], 0.7, 2); },
  matriarch: p => { for (let i = 0; i < 26; i++) FX.parts.push({ x: p.x + rnd(-14, 14), y: p.mid, vx: rnd(-70, 70), vy: rnd(-100, -30), g: 240, life: rnd(0.6, 1.1), max: 0, c: pick([R.T[3], R.T[2], R.T[1]]), s: 2, floor: p.y + 2 }); },
  honeyheart: p => spark(p.x, p.mid, [R.G[3], R.R[3]], 8, 40),
};
for (const [k, fn] of Object.entries(DEATH)) registerDeath(k, fn);
