// Rift / Abyss boss B: death bursts, idle frames and signature events.
import { RAMPS, WHITE } from '../../gfx/palette.js';
import { IDLE, variant, flapRows } from '../../ui/anim.js';
import { FX, registerDeath, onFx, puff, ring, spark, rnd, pick, shake, flash, floatText } from '../../ui/fx.js';

const R = RAMPS;
const fountain = (p, cols, n = 40, spd = 110) => { for (let i = 0; i < n; i++) FX.parts.push({ x: p.x + rnd(-12, 12), y: p.mid + rnd(-14, 14), vx: rnd(-spd, spd), vy: rnd(-spd * 1.5, -20), g: 220, life: rnd(0.8, 1.4), max: 0, c: pick(cols), s: 1 + (i % 3 === 0), bounce: true, floor: p.y }); };
registerDeath('shadowstalker', p => { fountain(p, [R.V[1], R.V[2], R.V[3], R.R[2]]); ring(p.x, p.mid, R.V[3], 0.7, 1.8); shake(4); flash(R.V[2], 0.35); });
registerDeath('stormeagle', p => { fountain(p, [R.B[3], R.G[3], WHITE, R.B[2]]); for (let i = 0; i < 20; i++) FX.parts.push({ x: p.x + rnd(-12, 12), y: p.mid, vx: rnd(-30, 30), vy: rnd(-20, 10), g: 25, life: rnd(1, 1.7), max: 0, c: pick([R.B[2], R.W[3]]), s: 2, sway: rnd(2, 5) }); ring(p.x, p.mid, R.G[3], 0.7, 2); flash(R.G[3], 0.4); shake(4); });
registerDeath('eyestorm', p => { fountain(p, [R.W[3], R.B[3], R.R[3], WHITE]); ring(p.x, p.mid, WHITE, 0.8, 2.2); ring(p.x, p.mid, R.B[3], 0.6, 1.4); flash(WHITE, 0.4); shake(4); });
for (const k of ['chimera', 'chimeragoat']) registerDeath(k, p => { fountain(p, [R.F[2], R.F[3], R.W[3], R.V[2], R.G[3]]); ring(p.x, p.mid, R.G[3], 0.7, 2); shake(4); });
registerDeath('swampking', p => { fountain(p, [R.M[2], R.M[3], R.G[3], R.T[2]]); ring(p.x, p.mid, R.M[3], 0.7, 1.8); puff(p.x, p.y, 6, R.M[1]); shake(4); });
registerDeath('frog', p => { spark(p.x, p.mid, [R.M[3], R.M[2]], 8, 50); });
registerDeath('phoenix', p => { fountain(p, [R.O[3], R.O[2], R.G[3], R.R[2], WHITE], 60, 130); ring(p.x, p.mid, R.G[3], 0.9, 2.4); ring(p.x, p.mid, R.O[2], 0.6, 1.5); flash(R.O[3], 0.5); shake(4); });

Object.assign(IDLE, {
  shadowstalker: { blink: { chars: 'e', with: 'V' } },
  stormeagle: { frames: (rows, t, e) => { const f = [-1, 0, 1, 0][Math.floor(t * (e.state === 'windup' ? 12 : 6) + e.uid) % 4]; return { rows: variant(rows, 'eag' + f, r => flapRows(r, 3, 12, f, 3)), pad: 3 }; } },
  phoenix: { blink: { chars: 'e', with: 'G' }, frames: (rows, t, e) => { const f = [-1, 0, 1, 0][Math.floor(t * 5 + e.uid) % 4]; return { rows: variant(rows, 'phx' + f, r => flapRows(r, 3, 12, f, 3)), pad: 3 }; } },
  chimera: { blink: { chars: 'e', with: 'F' } },
  swampking: { blink: { chars: 'y', with: 'M' } },
  frog: { blink: { chars: 'y', with: 'M' } },
});

onFx('rebirth', (ev, v) => { const q = v.pos[ev.uid]; flash(R.O[3], 0.7); shake(5); if (q) { ring(q.x, q.mid, R.G[3], 0.9, 2.6); ring(q.x, q.mid, R.O[2], 0.7, 1.6); spark(q.x, q.mid, [R.O[3], R.G[3], WHITE, R.R[2]], 40, 140); floatText(q.x, q.top - 14, 'REBORN!', R.G[3], { life: 1.6, rise: 10, scale: 2 }); } });
