// Biome 5 death bursts and event FX (frost, snow, lightning).
import { RAMPS, WHITE } from '../../gfx/palette.js';
import { FX, registerDeath, onFx, puff, ring, spark, rnd, pick, shake, flash, floatText } from '../../ui/fx.js';

const R = RAMPS;
const snowBurst = (p, n = 12) => { for (let i = 0; i < n; i++) FX.parts.push({ x: p.x + rnd(-6, 6), y: p.mid + rnd(-5, 5), vx: rnd(-50, 50), vy: rnd(-70, -10), g: 80, life: rnd(0.5, 1), max: 0, c: pick([WHITE, R.W[2], R.B[3]]), s: 1 + (i % 3 === 0) }); };
registerDeath('yeti', p => { snowBurst(p, 22); ring(p.x, p.mid, R.B[3], 0.5, 1.4); puff(p.x, p.y, 4, R.W[2]); shake(2); });
registerDeath('lumiukko', p => { snowBurst(p, 16); FX.parts.push({ x: p.x, y: p.top + 3, vx: 20, vy: -60, g: 200, life: 1, max: 0, c: R.S[0], s: 3, bounce: true, floor: p.y }); });
registerDeath('assassin', p => { spark(p.x, p.mid, [R.S[3], R.V[2], WHITE], 12, 70); ring(p.x, p.mid, R.V[2], 0.3); });
registerDeath('shaman', p => { spark(p.x, p.mid, [R.B[3], R.T[3], WHITE], 14, 60); ring(p.x, p.mid, R.T[3], 0.4); });
registerDeath('thundercloud', p => { spark(p.x, p.mid, [R.G[3], WHITE, R.B[3]], 16, 90); flash(R.G[3], 0.25); });
registerDeath('icecrystal', p => { spark(p.x, p.mid, [R.B[3], WHITE, R.B[2]], 12, 80); });
registerDeath('totem', p => { for (let i = 0; i < 12; i++) FX.parts.push({ x: p.x + rnd(-6, 6), y: p.mid + rnd(-8, 8), vx: rnd(-50, 50), vy: rnd(-90, -20), g: 220, life: rnd(0.5, 0.9), max: 0, c: pick([R.G[2], R.B[2], R.R[2], R.V[2]]), s: 2, bounce: true, floor: p.y }); ring(p.x, p.mid, R.G[3], 0.4); });
registerDeath('frostwraith', p => { snowBurst(p, 36); ring(p.x, p.mid, WHITE, 0.6, 1.8); shake(3); });
registerDeath('giantbat', p => { for (let i = 0; i < 20; i++) FX.parts.push({ x: p.x + rnd(-14, 14), y: p.mid + rnd(-10, 10), vx: rnd(-40, 40), vy: rnd(-40, -5), g: 25, life: rnd(1, 1.7), max: 0, c: pick([R.V[1], R.V[2], R.V[0]]), s: 2, sway: rnd(2, 5) }); ring(p.x, p.mid, R.V[3], 0.6, 1.6); });
registerDeath('batling', p => { for (let i = 0; i < 5; i++) FX.parts.push({ x: p.x, y: p.mid, vx: rnd(-25, 25), vy: rnd(-30, -5), g: 30, life: 0.9, max: 0, c: R.V[2], s: 1, sway: 3 }); });

// events from the sim
onFx('yetiDeath', ev => { flash(R.B[3], 0.4); shake(3); floatText(ev.px ?? 82, 150, 'DEATH CHILL', R.B[3], { life: 1.4, rise: 14 }); });
onFx('prime', (ev, view) => { const q = view.pos[ev.uid]; if (q) { ring(q.x, q.mid, R.B[3], 0.5); floatText(q.x, q.top - 14, ev.text, R.B[3], { life: 1.2, rise: 6 }); } });
onFx('healfx', (ev, view) => { const q = view.pos[ev.uid]; if (q) { spark(q.x, q.mid, [R.T[3], R.M[3], WHITE], 10, 40, { up: 25, g: -20 }); floatText(q.x, q.top - 6, '+HEAL', R.T[3], { life: 0.9, rise: 10 }); } });
onFx('vanish', (ev, view) => { const q = view.pos[ev.uid]; if (q) { spark(q.x, q.mid, [R.S[3], R.V[2]], 12, 60); ring(q.x, q.mid, R.V[2], 0.3); } });
onFx('appear', (ev, view) => { const q = view.pos[ev.uid]; if (q) spark(q.x, q.mid, [WHITE, R.V[3]], 8, 50); });
onFx('chilled', () => { flash(R.B[3], 0.18); shake(1); });
onFx('flyoff', (ev, view) => { shake(3); flash(R.V[2], 0.25); });
onFx('land', (ev, view) => { shake(4); flash(WHITE, 0.3); const q = view.pos[ev.uid]; if (q) { puff(q.x, q.y, 6, R.S[3]); ring(q.x, q.y, R.S[3], 0.4, 1.3); } });
