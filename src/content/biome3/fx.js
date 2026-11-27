// Biome 3 death bursts + event FX (crow theft, vampire drain, bats, Lich revive).
import { RAMPS, WHITE } from '../../gfx/palette.js';
import { fmt } from '../../data/balance.js';
import { A, fieldPos } from '../../ui/kit.js';
import { FX, registerDeath, puff, ring, spark, rnd, pick, floatText, flash, shake, onFx, slowmo, banner } from '../../ui/fx.js';

const R = RAMPS;
const bones = p => { for (let i = 0; i < 8; i++) FX.parts.push({ x: p.x + rnd(-5, 5), y: p.mid, vx: rnd(-50, 50), vy: rnd(-80, -30), g: 240, life: rnd(0.5, 0.9), max: 0, c: pick([R.W[3], R.W[2], R.W[1]]), s: 2, floor: p.y + 2, bounce: true }); };
const DEATH = {
  skeleton: p => { bones(p); puff(p.x, p.y, 3, R.S[3]); },
  zombie: p => { puff(p.x, p.y, 4, R.M[1]); FX.decals.push({ x: p.x, y: p.y, w: 9, c: R.M[1], life: 1.8, max: 1.8 }); },
  crow: p => { for (let i = 0; i < 10; i++) FX.parts.push({ x: p.x + rnd(-8, 8), y: p.mid, vx: rnd(-25, 25), vy: rnd(-20, 20), g: 40, life: rnd(0.8, 1.3), max: 0, c: pick([R.S[1], R.S[2], R.S[0]]), s: 2, sway: rnd(3, 6) }); },
  vampire: p => { for (let i = 0; i < 10; i++) FX.parts.push({ x: p.x + rnd(-6, 6), y: p.mid, vx: rnd(-40, 40), vy: rnd(-60, -20), g: 100, life: rnd(0.5, 0.9), max: 0, c: pick([R.R[2], R.R[1]]), s: 2 }); },
  banshee: p => { ring(p.x, p.mid, R.B[3], 0.7, 1.6); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.28; FX.parts.push({ x: p.x, y: p.mid, vx: Math.cos(a) * 30, vy: Math.sin(a) * 30 - 20, g: -20, life: rnd(0.6, 1), max: 0, c: pick([R.B[3], WHITE]), s: 2 }); } },
  skeletongang: p => { bones(p); bones(p); bones(p); ring(p.x, p.mid, R.W[2], 0.7, 1.8); },
  lich: p => { for (let i = 0; i < 40; i++) { const a = rnd(0, 6.28); FX.parts.push({ x: p.x, y: p.mid, vx: Math.cos(a) * rnd(30, 90), vy: Math.sin(a) * rnd(30, 90) - 20, g: -10, life: rnd(0.8, 1.5), max: 0, c: pick([R.B[3], R.V[3], WHITE]), s: 2 }); } ring(p.x, p.mid, R.V[2], 0.9, 2); ring(p.x, p.mid, R.B[3], 0.6, 1.2); },
};
for (const [k, fn] of Object.entries(DEATH)) registerDeath(k, fn);

onFx('steal', (ev, view) => { const q = view.pos[ev.uid]; if (q) { floatText(q.x, q.top - 6, 'STOLEN!', R.R[3], { life: 1.1 }); floatText(q.x, q.top - 14, `-${fmt(ev.n)}G`, R.G[3], { life: 1.1 }); spark(q.x, q.mid, [R.G[3], R.G[2]], 8, 40, { up: 30 }); A.sfx('caw'); } });
onFx('stealback', (ev) => { const [x, y] = fieldPos(ev.x, ev.y); floatText(x, y - 30, 'RETURNED X2', R.G[3], { scale: 2, life: 1.4 }); spark(x, y - 12, [R.G[3], R.G[2], WHITE], 14, 60, { up: 40 }); A.sfx('coin'); });
onFx('drain', (ev, view) => { const q = view.pos[ev.uid]; if (q) { spark(q.x, q.mid, [R.R[3], R.R[2]], 8, 30, { up: 30, g: -10 }); floatText(q.x, q.top - 6, 'DRAIN', R.R[3], { life: 0.6 }); A.sfx('gulp'); } });
onFx('batburst', (ev) => { const [x, y] = fieldPos(ev.x, ev.y); for (let i = 0; i < 12; i++) FX.parts.push({ x, y: y - 8, vx: rnd(-50, 50), vy: rnd(-60, -10), g: 20, life: rnd(0.5, 0.9), max: 0, c: R.V[1], s: 2 }); });
onFx('lichdie', (ev, view) => { const q = view.pos[ev.uid]; flash(R.B[3], 0.5); shake(3); slowmo(0.5, 0.3); A.sfx('soul'); if (q) { ring(q.x, q.mid, R.B[3], 0.8, 2); floatText(q.x, q.top - 8, 'NOT YET...', R.B[3], { scale: 2, life: 1.4 }); } });
onFx('lichrevive', (ev, view) => { const q = view.pos[ev.uid]; flash(R.V[3], 0.7); shake(4); A.sfx('revive'); banner('THE LICH RISES', R.V[3], { life: 1.5, sub: ev.broken >= 3 ? 'ALL JARS BROKEN: WEAK!' : `${3 - ev.broken} JAR${3 - ev.broken === 1 ? '' : 'S'} SURVIVED`, subc: ev.broken >= 3 ? R.G[3] : R.R[3] }); if (q) { ring(q.x, q.mid, R.V[2], 0.9, 2.2); spark(q.x, q.mid, [R.V[3], R.B[3], WHITE], 40, 120); } });
onFx('summon', (ev, view) => { const q = view.pos[ev.uid]; if (q && A.game.run?.biome === 3) { puff(q.x, q.y, 4, R.S[3]); A.sfx('rattle'); } });
