// Biome 6 death bursts and events (bubbles, water, shards).
import { RAMPS, WHITE } from '../../gfx/palette.js';
import { FX, registerDeath, onFx, puff, ring, spark, rnd, pick, shake, flash, floatText } from '../../ui/fx.js';

const R = RAMPS;
const bubbles = (p, n = 10) => { for (let i = 0; i < n; i++) FX.parts.push({ x: p.x + rnd(-7, 7), y: p.mid + rnd(-6, 6), vx: rnd(-14, 14), vy: rnd(-50, -15), g: -30, life: rnd(0.7, 1.3), max: 0, c: pick([R.B[3], WHITE, R.T[3]]), s: 1 + (i % 3 === 0), sway: rnd(2, 4) }); };
registerDeath('mermaid', p => { bubbles(p, 24); ring(p.x, p.mid, R.T[3], 0.5, 1.5); spark(p.x, p.mid, [R.P[3], R.T[3], WHITE], 12, 60); });
registerDeath('shark', p => { bubbles(p, 14); for (let i = 0; i < 8; i++) FX.parts.push({ x: p.x + rnd(-8, 8), y: p.mid, vx: rnd(-40, 40), vy: rnd(-50, -10), g: 200, life: 0.6, max: 0, c: R.R[2], s: 2, floor: p.y }); });
registerDeath('jellyfish', p => { bubbles(p, 10); spark(p.x, p.mid, [R.B[3], WHITE, R.V[3]], 14, 70); ring(p.x, p.mid, R.B[3], 0.35); });
registerDeath('scorpion', p => { spark(p.x, p.mid, [R.R[2], R.R[1], R.T[3]], 10, 60); puff(p.x, p.y, 3, R.F[2]); });
registerDeath('gargoyle', p => { for (let i = 0; i < 10; i++) FX.parts.push({ x: p.x + rnd(-6, 6), y: p.mid + rnd(-8, 8), vx: rnd(-40, 40), vy: rnd(-70, -10), g: 240, life: rnd(0.5, 0.9), max: 0, c: pick([R.S[2], R.S[3], R.S[1]]), s: 2, bounce: true, floor: p.y }); puff(p.x, p.y, 4, R.S[2]); shake(2); });
registerDeath('hydra', p => { bubbles(p, 30); ring(p.x, p.mid, R.T[3], 0.6, 1.8); shake(3); flash(R.T[3], 0.25); });
registerDeath('hydrahead', p => { bubbles(p, 6); });
registerDeath('possessedknight', p => { for (let i = 0; i < 26; i++) FX.parts.push({ x: p.x + rnd(-12, 12), y: p.mid + rnd(-14, 14), vx: rnd(-60, 60), vy: rnd(-100, -20), g: 260, life: rnd(0.7, 1.2), max: 0, c: pick([R.S[3], R.S[2], R.V[2], WHITE]), s: 2, bounce: true, floor: p.y }); ring(p.x, p.mid, R.V[3], 0.6, 1.8); });
registerDeath('knightbare', p => { for (let i = 0; i < 18; i++) FX.parts.push({ x: p.x + rnd(-10, 10), y: p.mid + rnd(-12, 12), vx: rnd(-50, 50), vy: rnd(-90, -20), g: 250, life: rnd(0.7, 1.1), max: 0, c: pick([R.W[2], R.V[2], WHITE]), s: 2, bounce: true, floor: p.y }); ring(p.x, p.mid, R.V[3], 0.6, 1.8); });

onFx('song', (ev, v) => { const q = v.pos[ev.uid]; if (q) { for (let i = 0; i < 3; i++) floatText(q.x + (i - 1) * 8, q.top - 4 - i * 6, '~', R.P[3], { life: 1.2, rise: 16 }); ring(q.x, q.mid, R.P[3], 0.6, 2); } flash(R.P[2], 0.14); A_sfx('song'); });
onFx('songEnd', (ev, v) => { const q = v.pos[ev.uid]; if (q) floatText(q.x, q.top - 8, 'SONG ENDS', R.T[3], { life: 1, rise: 8 }); });
onFx('zapped', (ev, v) => { const q = v.pos[ev.uid]; flash(R.G[3], 0.3); shake(2); if (q) { spark(q.x, q.mid, [R.G[3], WHITE, R.B[3]], 14, 80); floatText(q.x, q.top - 6, 'SHOCK!', R.G[3], { life: 0.9, rise: 10 }); } });
onFx('armorbreak', (ev, v) => { const q = v.pos[ev.uid]; shake(4); flash(WHITE, 0.3); if (q) { spark(q.x, q.mid, [R.S[3], R.S[2], WHITE], 20, 100); ring(q.x, q.mid, WHITE, 0.4, 1.6); } });

import { A } from '../../ui/kit.js';
import { registerSfx, tone, noise } from '../../audio.js';
function A_sfx(n) { A.sfx(n); }
registerSfx('song', () => { tone(660, 880, 0.3, 'sine', 0.1); tone(880, 990, 0.3, 'sine', 0.08, 0.15); tone(990, 660, 0.4, 'sine', 0.08, 0.3); });
