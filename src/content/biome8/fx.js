// Biome 8 death bursts and events (void, stars, glitch).
import { RAMPS, WHITE } from '../../gfx/palette.js';
import { FX, registerDeath, onFx, puff, ring, spark, rnd, pick, shake, flash, floatText } from '../../ui/fx.js';

const R = RAMPS;
const stars = (p, n = 18, spd = 70, cols = [WHITE, R.V[3], R.B[3]]) => { for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), v = rnd(spd * 0.3, spd); FX.parts.push({ x: p.x, y: p.mid, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 0, life: rnd(0.5, 1), max: 0, c: pick(cols), s: 1 + (i % 4 === 0) }); } };
registerDeath('alien', p => { stars(p, 20, 70, [R.T[3], WHITE, R.B[3]]); ring(p.x, p.mid, R.T[3], 0.4, 1.5); });
registerDeath('invader', p => { for (let i = 0; i < 10; i++) FX.parts.push({ x: p.x + rnd(-6, 6), y: p.mid + rnd(-4, 4), vx: rnd(-40, 40), vy: rnd(-40, 20), g: 0, life: 0.6, max: 0, c: R.G[3], s: 2 }); });
registerDeath('dna', p => { stars(p, 16, 60, [R.T[3], R.P[3], WHITE]); ring(p.x, p.mid, R.T[2], 0.35); });
registerDeath('genie', p => { stars(p, 22, 60, [R.B[3], R.G[3], WHITE]); ring(p.x, p.mid, R.B[3], 0.5, 1.4); puff(p.x, p.mid, 4, R.B[2]); });
registerDeath('curse', p => { stars(p, 18, 50, [R.V[2], R.R[2], WHITE]); ring(p.x, p.mid, R.V[3], 0.45, 1.5); });
registerDeath('enchanter', p => { stars(p, 20, 60, [R.G[3], R.B[3], WHITE]); ring(p.x, p.mid, R.G[3], 0.45, 1.5); });
registerDeath('voidorb', p => { stars(p, 24, 80, [R.V[3], R.V[2], WHITE]); ring(p.x, p.mid, R.V[3], 0.5, -1.2); });
registerDeath('colossus', p => { for (let i = 0; i < 24; i++) FX.parts.push({ x: p.x + rnd(-10, 10), y: p.mid + rnd(-12, 12), vx: rnd(-50, 50), vy: rnd(-90, -10), g: 40, life: rnd(1, 1.6), max: 0, c: pick([R.S[2], R.S[3], R.V[2]]), s: 2, sway: rnd(1, 3) }); stars(p, 20, 60); ring(p.x, p.mid, R.V[3], 0.7, 1.8); shake(4); });
registerDeath('sentinel', p => { spark(p.x, p.mid, [R.B[3], WHITE, R.G[3]], 10, 60); });
registerDeath('core', p => { stars(p, 70, 130, [WHITE, R.V[3], R.B[3], R.G[3], R.O[3]]); ring(p.x, p.mid, WHITE, 0.9, 2.4); ring(p.x, p.mid, R.V[3], 0.7, 1.6); flash(WHITE, 0.6); shake(4); });

onFx('shuffle', () => { flash(R.T[3], 0.2); shake(1); A_sfx('rift'); });
onFx('swap', (ev, v) => { for (const u of [ev.a, ev.b]) { const q = v.pos[u]; if (q) { spark(q.x, q.mid, [R.B[3], WHITE], 8, 50); ring(q.x, q.mid, R.B[3], 0.3); } } });
onFx('dnaSpawn', (ev) => { spark(ev.x * 137 + 14, 160, [R.T[3], R.P[3]], 10, 40); });
onFx('stoneskin', (ev, v) => { const q = v.pos[ev.uid]; flash(R.S[3], 0.2); if (q) { ring(q.x, q.mid, R.S[3], 0.4, 1.5); floatText(q.x, q.top - 14, 'STONE SKIN', R.S[3], { life: 1.2, rise: 6 }); } });
onFx('coreHit', (ev, v) => { const q = v.pos[ev.uid]; shake(3); flash(WHITE, 0.3); if (q) { stars(q, 16, 90); ring(q.x, q.mid, R.V[3], 0.4, 1.6); floatText(q.x, q.top - 8, '-10%', R.V[3], { life: 1, rise: 12 }); } });
onFx('singCore', () => { flash(WHITE, 0.6); });

import { A } from '../../ui/kit.js';
function A_sfx(n) { A.sfx(n); }
