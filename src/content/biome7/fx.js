// Biome 7 death bursts and events (embers, sparks, iron).
import { RAMPS, WHITE } from '../../gfx/palette.js';
import { FX, registerDeath, onFx, puff, ring, spark, rnd, pick, shake, flash, floatText } from '../../ui/fx.js';

const R = RAMPS;
const embers = (p, n = 16, spd = 70) => { for (let i = 0; i < n; i++) FX.parts.push({ x: p.x + rnd(-7, 7), y: p.mid + rnd(-6, 6), vx: rnd(-spd, spd), vy: rnd(-spd * 1.4, -10), g: 60, life: rnd(0.5, 1), max: 0, c: pick([R.O[3], R.O[2], R.G[3], R.R[2]]), s: 1 + (i % 3 === 0) }); };
const chunks = (p, cols, n = 12) => { for (let i = 0; i < n; i++) FX.parts.push({ x: p.x + rnd(-8, 8), y: p.mid + rnd(-8, 8), vx: rnd(-50, 50), vy: rnd(-90, -20), g: 240, life: rnd(0.5, 0.9), max: 0, c: pick(cols), s: 2, bounce: true, floor: p.y }); };
registerDeath('demon', p => { embers(p, 26); ring(p.x, p.mid, R.O[2], 0.5, 1.6); flash(R.O[2], 0.2); shake(2); });
registerDeath('golem', p => { chunks(p, [R.S[2], R.S[3], R.S[1], R.O[2]], 16); puff(p.x, p.y, 5, R.S[2]); shake(3); });
registerDeath('masks', p => { chunks(p, [R.G[2], R.G[3], R.R[2]], 10); spark(p.x, p.mid, [R.G[3], WHITE], 10, 60); });
registerDeath('masksred', p => { chunks(p, [R.R[2], R.R[3], R.G[3]], 10); spark(p.x, p.mid, [R.R[3], WHITE], 10, 60); });
for (const k of ['matryoshka', 'matryoshka2', 'matryoshka3']) registerDeath(k, p => { chunks(p, [R.R[2], R.P[3], R.G[2]], 8); puff(p.x, p.y, 2, R.F[2]); });
registerDeath('protector', p => { spark(p.x, p.mid, [R.B[3], WHITE, R.B[2]], 14, 70); ring(p.x, p.mid, R.B[3], 0.4); });
registerDeath('bear', p => { chunks(p, [R.F[2], R.F[1], R.P[3]], 6); });
registerDeath('dragon', p => { embers(p, 40, 90); ring(p.x, p.mid, R.O[3], 0.7, 2); flash(R.O[2], 0.35); shake(4); });
registerDeath('warlord', p => { embers(p, 50, 110); chunks(p, [R.S[2], R.S[3], R.R[2], R.O[2]], 22); ring(p.x, p.mid, R.G[3], 0.8, 2.2); ring(p.x, p.mid, R.O[2], 0.6, 1.5); flash(WHITE, 0.4); shake(4); });

onFx('maskwarn', (ev, v) => { const q = v.pos[ev.uid]; if (q) { floatText(q.x, q.top - 8, '!', R.R[3], { life: 0.8, rise: 4 }); spark(q.x, q.mid, [R.R[3]], 6, 40); } });
onFx('maskred', (ev, v) => { const q = v.pos[ev.uid]; if (q) { ring(q.x, q.mid, R.R[2], 0.35); floatText(q.x, q.top - 10, 'REFLECT', R.R[3], { life: 1.2, rise: 6 }); } });
onFx('reflect', (ev, v) => { const q = v.pos[ev.uid]; if (q) spark(q.x, q.mid, [R.R[3], WHITE], 8, 60); });
onFx('ward', (ev, v) => { const q = v.pos[ev.uid]; if (q) { ring(q.x, q.mid, R.B[3], 0.4); spark(q.x, q.mid, [R.B[3], WHITE], 8, 40); } });
onFx('redirect', (ev, v) => { const q = v.pos[ev.uid]; shake(3); flash(R.O[3], 0.25); if (q) { spark(q.x, q.mid, [R.O[3], R.G[3], WHITE], 20, 100); ring(q.x, q.mid, R.O[2], 0.4, 1.5); floatText(q.x, q.top - 10, 'RETURNED!', R.G[3], { life: 1, rise: 10 }); } });
