// Rift / Abyss bosses A — view side: sprites, idle frames, overlays (nightfall spotlight), event FX.
import '../common-a/view.js';
import './art.js';
import './fx.js';
import { RAMPS, INK, WHITE } from '../../gfx/palette.js';
import { A, fieldPos } from '../../ui/kit.js';
import { FIELD_OVERLAYS, ENEMY_DECOR } from '../../ui/fight.js';
import { FX, ring, spark, puff, shake, flash, floatText, onFx, banner, slowmo, rnd } from '../../ui/fx.js';
import { IDLE, variant, flapRows, shiftRows } from '../../ui/anim.js';
import { HAZARD_FX } from '../common-a/view.js';

const R = RAMPS;

Object.assign(IDLE, {
  obelisk: { frames: (rows, t, e) => rows },
  owl: { blink: { chars: 'k', with: 'S' } },
  phantomking: { blink: { chars: 'e', with: 'k' } },
  beehive: { blink: { chars: 'e', with: 'g' } },
  orbman: { blink: { chars: 'e', with: 'F' } },
  matriarch: { blink: { chars: 'e', with: 'T' } },
});

// ---- nightfall: the room goes dark except a glow around the Owl (follow it to keep tapping it)
let darkT = 0;
FIELD_OVERLAYS.push((ctx, G, t) => {
  const owl = G.enemies.find(e => !e.dead && e.id === 'owl');
  const night = owl && owl.night > 0 ? Math.min(1, owl.night / 0.5, (6 - owl.night) / 0.5 + 0.0001) : 0;
  darkT += (night - darkT) * 0.15;
  if (darkT < 0.02 || !owl) return;
  const { W, L } = A;
  const [ox, oy] = fieldPos(owl.x, owl.y), cy = oy - 22;
  // dark veil as stepped rings around a clear spotlight (cheap, pixel-honest)
  const steps = [[30, 0.0], [40, 0.3], [52, 0.55], [68, 0.78], [9999, 0.9]];
  ctx.fillStyle = INK;
  let prev = 0;
  for (const [r, a] of steps) {
    if (a > 0) {
      ctx.save();
      ctx.beginPath(); ctx.rect(0, L.FIELD, W, L.PANEL - L.FIELD); ctx.clip();
      ctx.globalAlpha = a * darkT;
      ctx.beginPath();
      if (r < 9000) ctx.arc(ox, cy, r, 0, Math.PI * 2); else ctx.rect(0, L.FIELD, W, L.PANEL - L.FIELD);
      if (prev > 0) ctx.arc(ox, cy, prev, 0, Math.PI * 2, true);
      ctx.fill('evenodd');
      ctx.restore();
    }
    prev = r;
  }
  ctx.globalAlpha = 1;
  // stars in the dark
  ctx.fillStyle = R.G[3];
  for (let i = 0; i < 18; i++) { const sx = (i * 47 + 13) % W, sy = L.FIELD + ((i * 29) % (L.PANEL - L.FIELD)); if (Math.hypot(sx - ox, sy - cy) > 60 && Math.floor(t * 2 + i) % 3) { ctx.globalAlpha = 0.5 * darkT; ctx.fillRect(sx, sy, 1, 1); } }
  ctx.globalAlpha = 1;
});

// ---- Phantom King solid/ghostT tell: icy sparkle while ghostT
ENEMY_DECOR.push((e, g) => { if (e.ghostT > 0 && Math.random() < 0.3) spark(g.x + rnd(-g.w / 2, g.w / 2), g.top + rnd(0, g.h), [R.B[3], R.V[3]], 1, 8, { up: 10, g: -6 }); });

onFx('beam', (ev, view) => {
  const q = view.pos[ev.uid]; if (!q) return;
  if (ev.frac <= 0) { floatText(q.x, q.top - 8, 'FIZZLED!', R.G[3], { scale: 2, life: 1 }); spark(q.x, q.mid, [R.V[3], WHITE], 20, 70); A.sfx('hzdefuse'); return; }
  flash(R.V[3], 0.45); shake(4); A.sfx('curse');
  for (let y = q.mid; y < A.L.PANEL; y += 3) FX.parts.push({ x: q.x + rnd(-3, 3), y, vx: rnd(-20, 20), vy: rnd(10, 60), g: 0, life: 0.4, max: 0, c: R.V[3], s: 2 });
});
onFx('nightfall', () => { flash(R.B[0], 0.5); A.sfx('hoot'); });
onFx('dawn', () => { flash(R.G[3], 0.35); A.sfx('chime'); });
onFx('owlblink', (ev, view) => { const q = view.pos[ev.uid]; if (q) { spark(q.x, q.mid, [R.G[3], R.B[3], WHITE], 12, 60); A.sfx('hoot'); } });
onFx('ghostfade', (ev, view) => { const q = view.pos[ev.uid]; if (q) { ring(q.x, q.mid, R.B[3], 0.5, 1.5); floatText(q.x, q.top - 6, 'PHASING...', R.B[3], { life: 0.9 }); A.sfx('wail'); } });
onFx('unphase', (ev, view) => { const q = view.pos[ev.uid]; if (q) { spark(q.x, q.mid, [WHITE, R.B[3]], 10, 50); floatText(q.x, q.top - 6, 'SOLID!', R.G[3], { life: 0.7 }); } });
onFx('summon', (ev, view) => { const q = view.pos[ev.uid]; if (q && ['phantomking', 'beehive', 'matriarch', 'obelisk'].includes(A.game.enemies.find(e => e.uid === ev.uid)?.id)) { puff(q.x, q.mid, 3, R.S[3]); A.sfx('hzspawn'); } });

Object.assign(HAZARD_FX.BOOM, {
  star: p => { spark(p.x, p.y - 4, [R.G[3], WHITE], 16, 80); floatText(p.x, p.y - 22, 'STARFALL!', R.G[3]); },
  potion: p => { puff(p.x, p.y, 8, R.T[2]); floatText(p.x, p.y - 22, 'POISON!', R.T[3]); },
  potionb: p => { spark(p.x, p.y - 4, [R.B[3], WHITE], 16, 60); floatText(p.x, p.y - 22, 'FROZEN!', R.B[3]); },
  potionr: p => { spark(p.x, p.y - 4, [R.R[3], R.R[2]], 16, 60, { up: 20 }); floatText(p.x, p.y - 22, 'HEALS BOSS', R.R[3]); },
  goo: p => { puff(p.x, p.y, 6, R.T[2]); floatText(p.x, p.y - 22, 'GUMMED!', R.T[3]); },
  honeyheart: () => {},
});
Object.assign(HAZARD_FX.DEFUSE, {
  rune: p => { spark(p.x, p.y - 6, [R.V[3], WHITE], 12, 60); floatText(p.x, p.y - 20, 'RUNE BROKEN', R.V[3]); },
  star: p => { spark(p.x, p.y - 4, [R.G[3], WHITE], 8, 40); floatText(p.x, p.y - 20, 'WISH!', R.G[3]); },
  potion: p => { puff(p.x, p.y, 3, R.T[2]); floatText(p.x, p.y - 20, 'POP', R.T[3]); },
  potionb: p => { puff(p.x, p.y, 3, R.B[2]); floatText(p.x, p.y - 20, 'POP', R.B[3]); },
  potionr: p => { puff(p.x, p.y, 3, R.R[2]); floatText(p.x, p.y - 20, 'POP', R.R[3]); },
  honeyheart: p => { spark(p.x, p.y - 6, [R.G[3], R.R[3]], 10, 40, { up: 30 }); floatText(p.x, p.y - 20, '+12% HP', R.G[3]); A.sfx('heal'); },
  goo: p => { puff(p.x, p.y, 4, R.T[2]); floatText(p.x, p.y - 20, 'SCRUBBED', R.T[3]); },
});
