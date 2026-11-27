// Biome 4 death bursts + event FX (bombs, traps, rockfall, joker, clanker parts, magic pot).
import { RAMPS, WHITE } from '../../gfx/palette.js';
import { A, fieldPos } from '../../ui/kit.js';
import { FX, registerDeath, puff, ring, spark, rnd, pick, floatText, flash, shake, onFx } from '../../ui/fx.js';
import { HAZARD_FX } from '../common-a/view.js';

const R = RAMPS;
const DEATH = {
  minegoblin: p => { puff(p.x, p.y, 3, R.F[2]); spark(p.x, p.mid, [R.M[3], R.G[3]], 8, 50); },
  clanker: p => { for (let i = 0; i < 10; i++) FX.parts.push({ x: p.x + rnd(-8, 8), y: p.mid, vx: rnd(-60, 60), vy: rnd(-90, -30), g: 260, life: rnd(0.5, 0.9), max: 0, c: pick([R.S[3], R.S[2], R.G[3], R.O[2]]), s: 2, floor: p.y + 2, bounce: true }); A.sfx('clank'); },
  clankarm: p => spark(p.x, p.mid, [R.S[3], R.G[3]], 6, 40),
  clankleg: p => spark(p.x, p.mid, [R.S[3], R.G[3]], 6, 40),
  magicpot: p => { for (let i = 0; i < 24; i++) FX.parts.push({ x: p.x + rnd(-6, 6), y: p.mid, vx: rnd(-50, 50), vy: rnd(-110, -30), g: 200, life: rnd(0.6, 1.1), max: 0, c: pick([R.V[3], R.V[2], R.G[3], R.B[3]]), s: 2 }); ring(p.x, p.mid, R.V[2], 0.6, 1.6); },
  orc: p => { puff(p.x, p.y, 4, R.F[2]); spark(p.x, p.mid, [R.M[3], R.M[2]], 8, 50); },
  joker: p => { spark(p.x, p.mid, [R.V[3], R.R[3], R.G[3], WHITE], 16, 80); },
  saboteur: p => { ring(p.x, p.mid, R.O[3], 0.7, 2); spark(p.x, p.mid, [R.O[3], R.G[3], R.R[2], WHITE], 40, 120); },
  boulder: p => { for (let i = 0; i < 30; i++) FX.parts.push({ x: p.x + rnd(-14, 14), y: p.mid + rnd(-10, 10), vx: rnd(-70, 70), vy: rnd(-110, -20), g: 260, life: rnd(0.7, 1.2), max: 0, c: pick([R.S[3], R.S[2], R.S[1], R.B[3]]), s: 2, floor: p.y + 2, bounce: true }); ring(p.x, p.y, R.S[3], 0.8, 2); },
};
for (const [k, fn] of Object.entries(DEATH)) registerDeath(k, fn);

Object.assign(HAZARD_FX.BOOM, {
  bomb: p => { ring(p.x, p.y - 6, R.O[3], 0.4, 2); spark(p.x, p.y - 6, [R.O[3], R.G[3], WHITE, R.R[2]], 26, 100); floatText(p.x, p.y - 22, 'BOOM!', R.O[3], { scale: 2 }); flash(R.O[2], 0.3); },
  trapbomb: p => HAZARD_FX.BOOM.bomb(p),
  rock: p => { puff(p.x, p.y, 8, R.S[2]); spark(p.x, p.y - 4, [R.S[3], R.F[3]], 16, 70); floatText(p.x, p.y - 22, 'CRUSH!', R.S[3]); },
  bolt: p => puff(p.x, p.y, 2, R.S[2]),
  trap: p => { spark(p.x, p.y - 4, [R.G[3], WHITE], 12, 60); floatText(p.x, p.y - 22, 'SNAP!', R.O[3]); },
});
Object.assign(HAZARD_FX.DEFUSE, {
  bomb: p => { spark(p.x, p.y - 8, [WHITE, R.G[3]], 10, 50); floatText(p.x, p.y - 22, 'DEFUSED', R.G[3]); },
  trapbomb: p => HAZARD_FX.DEFUSE.bomb(p),
  rock: p => { puff(p.x, p.y, 3, R.S[2]); floatText(p.x, p.y - 22, 'SMASH', R.S[3]); },
  bolt: p => { spark(p.x, p.y - 4, [R.G[3], R.G[2]], 8, 40); floatText(p.x, p.y - 14, '+SCRAP', R.G[3]); A.sfx('coin'); },
  trap: p => { spark(p.x, p.y - 4, [R.O[3], R.G[3]], 10, 60); floatText(p.x, p.y - 22, 'SPRUNG!', R.O[3]); },
  rockwall: p => { for (let i = 0; i < 26; i++) FX.parts.push({ x: p.x + rnd(-16, 16), y: p.y - rnd(0, 14), vx: rnd(-60, 60), vy: rnd(-90, -20), g: 260, life: rnd(0.6, 1), max: 0, c: pick([R.S[3], R.S[2], R.S[1]]), s: 2, floor: p.y + 2, bounce: true }); shake(3); ring(p.x, p.y, R.S[3], 0.6, 1.6); floatText(p.x, p.y - 22, 'WALL BROKEN!', R.G[3], { scale: 1 }); flash(WHITE, 0.3); A.sfx('rockfall'); },
});
HAZARD_FX.DEFUSE.soul = p => { spark(p.x, p.y - 6, [R.B[3], WHITE, R.V[3]], 14, 60, { up: 30, g: -20 }); floatText(p.x, p.y - 20, 'SHATTERED', R.B[3]); };

onFx('trapspring', (ev) => { const [x, y] = fieldPos(ev.x, ev.y); puff(x, y, 4, R.O[2]); shake(2); floatText(x, y - 26, 'BOMBS!', R.O[3], { scale: 2 }); A.sfx('warn'); });
onFx('joker', (ev) => { const [x, y] = fieldPos(ev.x, ev.y); const col = { foe: R.R[3], xp: R.B[3], gold: R.G[3] }[ev.roll]; ring(x, y - 8, col, 0.5, 1.6); spark(x, y - 8, [col, WHITE, R.V[3]], 20, 90); floatText(x, y - 28, { foe: 'SURPRISE!', xp: 'BIG XP!', gold: 'JACKPOT!' }[ev.roll], col, { scale: 2, life: 1 }); A.sfx('jester'); });
onFx('rockfall', (ev) => { shake(3); A.sfx('rockfall'); });
onFx('enrage', (ev, view) => { const q = view.pos[ev.uid]; if (q) { ring(q.x, q.mid, R.R[3], 0.5, 1.5); floatText(q.x, q.top - 6, 'ENRAGED!', R.R[3]); A.sfx('growl'); } });
onFx('potspawn', (ev, view) => { const q = view.pos[ev.uid]; if (q) { spark(q.x, q.top, [R.V[3], R.G[3]], 10, 50, { up: 30 }); A.sfx('hzspawn'); } });
