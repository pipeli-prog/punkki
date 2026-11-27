// Falling Rocks: the ceiling gives way. Tap rocks before they land (big ones take 2 taps); each rock that lands
// hurts. 12 seconds, getting denser. Rewards scale with rocks smashed; a clean run pays a bonus.
import { RAMPS, INK, WHITE, UI } from '../../gfx/palette.js';
import { drawSprite, compile } from '../../gfx/sprite.js';
const big = (rows, x, feet, k = 2) => { const c = compile(rows); A.ctx.drawImage(c, Math.round(x - c.width * k / 2), Math.round(feet - c.height * k), c.width * k, c.height * k); };
import { A, rect, text, region, alpha, clamp } from '../kit.js';
import { registerSfx, tone, noise } from '../../audio.js';
import { shake, flash } from '../fx.js';
import { registerMinigame, begin, finish, cue, burst, pop } from './core.js';

const R = RAMPS;
export const ROCKS = { time: 12, every0: 0.95, every1: 0.42, fall0: 1.7, fall1: 1.15, bigChance: 0.22 };
const ROCK = ['..SSSS..', '.SSSSSS.', 'SSSsSSSS', 'SSSSSsSS', 'SsSSSSSS', '.SSSSSS.', '..SSSS..'];
const BIG = ['...SSSSS...', '..SSSSSSS..', '.SSSsSSSSS.', 'SSSSSSSsSSS', 'SSsSSSSSSSS', 'SSSSSSSSSsS', '.SSSSsSSSS.', '..SSSSSSS..', '...SSSSS...'];
registerSfx('rocksmash', () => { noise(0.1, 0.3, 900); tone(160, 60, 0.1, 'square', 0.12); });
registerSfx('rockland', () => { noise(0.25, 0.45, 150); tone(70, 30, 0.25, 'sine', 0.4); });

registerMinigame('rocks', {
  title: 'FALLING ROCKS', col: R.O[3],
  howto: 'THE CEILING IS COMING DOWN! TAP THE ROCKS BEFORE THEY LAND. BIG ONES NEED 2 TAPS.',
  init(m) { m.rocks = []; m.smashed = 0; m.landed = 0; m.total = 0; m.nextT = 0; },
  preview(m, box) { drawCave(m, box); big(BIG, A.W / 2, box.y + 60 + Math.round(Math.sin(A.t * 3) * 3)); big(ROCK, A.W / 2 - 34, box.y + 96); big(ROCK, A.W / 2 + 36, box.y + 80); },
  draw(m, box, dt, final) {
    const t = A.t - m.tPlay, k = clamp(t / ROCKS.time, 0, 1);
    const ground = box.y + box.h - 56;
    drawCave(m, box, ground);
    if (!final) {
      // spawn
      if (t < ROCKS.time && t >= m.nextT) {
        const big = Math.random() < ROCKS.bigChance;
        const fall = ROCKS.fall0 + (ROCKS.fall1 - ROCKS.fall0) * k;
        m.rocks.push({ x: box.x + 18 + Math.random() * (box.w - 36), t0: A.t, fall, big, taps: big ? 2 : 1, wob: Math.random() * 6 });
        m.total++;
        m.nextT = t + ROCKS.every0 + (ROCKS.every1 - ROCKS.every0) * k + (Math.random() - 0.5) * 0.2;
        A.sfx('pebble');
      }
      for (const r of m.rocks) {
        const f = (A.t - r.t0) / r.fall;
        if (f >= 1 && !r.dead) {
          r.dead = true; m.landed++;
          A.sfx('rockland'); shake(3); flash(R.R[2], 0.25);
          burst(m, r.x, ground, [R.S[3], R.S[2], R.F[2]], 12, 50, 120);
          pop(m, r.x, ground - 14, 'OUCH', R.R[3]);
        }
      }
      m.rocks = m.rocks.filter(r => !r.dead);
      if (t >= ROCKS.time && !m.rocks.length) {
        const clean = m.landed === 0;
        return finish(m, { ok: true, smashed: m.smashed, landed: m.landed, total: m.total, label: clean ? 'FLAWLESS!' : 'SURVIVED', sub: `${m.smashed}/${m.total} SMASHED` });
      }
    }
    const top = box.y + 18;
    for (const r of m.rocks) {
      const f = clamp((A.t - r.t0) / r.fall, 0, 1), y = Math.round(top + (ground - top) * f * f), rows = r.big ? BIG : ROCK;
      // landing shadow grows as the rock falls
      const sw = Math.round(3 + f * (r.big ? 20 : 14));
      alpha(0.3 + f * 0.4, () => rect(Math.round(r.x - sw / 2), ground - 1, sw, 2, INK));
      if (f > 0.7 && Math.floor(A.t * 10) % 2) rect(Math.round(r.x - sw / 2), ground - 1, sw, 1, R.R[2]);
      const shakeX = r.hitT && A.t - r.hitT < 0.15 ? (Math.floor(A.t * 60) % 2 ? 1 : -1) : 0;
      big(rows, r.x + shakeX + Math.sin(A.t * 6 + r.wob) * 0.6, y);
      if (r.big && r.taps === 1) { rect(Math.round(r.x) - 4, y - 12, 8, 1, INK); rect(Math.round(r.x) - 1, y - 14, 1, 5, INK); }
      r.y = y; r.h = rows.length * 2;
      if (!final) { const rr = r; region(Math.round(r.x - 16), y - r.h - 8, 32, r.h + 14, { onDown: () => smash(m, rr) }); }
    }
    // HUD: time left + counts
    rect(box.x + 10, box.y + 4, box.w - 20, 4, INK);
    rect(box.x + 11, box.y + 5, Math.round((box.w - 22) * (1 - k)), 2, R.O[2]);
    text(`SMASHED ${m.smashed}`, box.x + 6, ground + 10, R.G[3], { outline: false });
    text(`HITS ${m.landed}`, box.x + box.w - 6, ground + 10, m.landed ? R.R[3] : R.S[3], { align: 'right', outline: false });
  },
});

function smash(m, r) {
  if (r.dead || m.state !== 'play') return;
  r.taps--; r.hitT = A.t;
  if (r.taps > 0) { A.sfx('crack'); burst(m, r.x, r.y - 4, [R.S[3], R.S[2]], 4, 30, 90); return; }
  r.dead = true; m.smashed++;
  A.sfx('rocksmash');
  burst(m, r.x, r.y - 4, [R.S[3], R.S[2], R.S[1], WHITE], r.big ? 16 : 10, 60, 140);
  pop(m, r.x, r.y - 10, r.big ? '+2' : '+1', R.G[3]);
  if (r.big) m.smashed++;
}

function drawCave(m, box, ground = box.y + box.h - 56) {
  // ceiling with cracks, back wall, floor
  rect(box.x, box.y, box.w, ground - box.y, R.S[0]);
  for (let x = box.x; x < box.x + box.w; x += 3) {
    const h = 6 + ((x * 7) % 5) + Math.round(Math.sin(x * 0.3) * 2);
    rect(x, box.y, 3, h, R.S[1]); rect(x, box.y + h, 3, 1, R.S[2]);
  }
  for (let i = 0; i < 6; i++) { const cx = box.x + 12 + i * 24, l = 4 + (i * 5) % 7; for (let j = 0; j < l; j++) rect(cx + (j % 2), box.y + 8 + j, 1, 1, INK); }
  rect(box.x, ground, box.w, box.y + box.h - ground, R.F[0]); rect(box.x, ground, box.w, 1, INK); rect(box.x, ground + 1, box.w, 1, R.F[1]);
  if (Math.random() < 0.3) burst(m, box.x + Math.random() * box.w, box.y + 10, [R.S[2]], 1, 5, 60);
  void UI;
}
