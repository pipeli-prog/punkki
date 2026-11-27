// Conduit Core: a ring of energy collapses onto the core; tap when it crosses the target ring. 12 rounds, the ring
// gets faster every round. Every 2 perfects raise the reward tier; MYTHIC needs all 12. One tap per round (input
// is locked between rounds, so a double tap can never count twice or skip a round).
import { RAMPS, INK, WHITE, UI, RARITY } from '../../gfx/palette.js';
import { RARITIES } from '../../data/items.js';
import { A, rect, text, region, alpha, clamp } from '../kit.js';
import { registerSfx, tone, noise } from '../../audio.js';
import { shake, flash } from '../fx.js';
import { registerMinigame, begin, finish, cue, burst, pop, minigameBox } from './core.js';

const R = RAMPS;
export const CONDUIT = { rounds: 12, r0: 60, r1: 4, dur0: 1.4, durStep: 0.042, tol: 4, gap: 0.34, tMin: 18, tMax: 50 };
export const conduitTier = hits => (hits >= CONDUIT.rounds ? 5 : Math.min(4, Math.floor(hits / 2)));
registerSfx('perfect', () => { tone(880, 1760, 0.12, 'square', 0.12); tone(1320, 1320, 0.1, 'triangle', 0.1, 0.05); });
registerSfx('zapfail', () => { noise(0.25, 0.35, 400); tone(200, 50, 0.3, 'sawtooth', 0.18); });
registerSfx('tierup', () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.1, 'square', 0.1, i * 0.05)));

function circle(cx, cy, r, c, th = 1, dash = 0) {
  const g = A.ctx; g.fillStyle = c;
  const n = Math.max(12, Math.round(r * 6.3));
  for (let i = 0; i < n; i++) {
    if (dash && Math.floor(i / dash) % 2) continue;
    const a = i / n * Math.PI * 2;
    for (let k = 0; k < th; k++) g.fillRect(Math.round(cx + Math.cos(a) * (r - k)), Math.round(cy + Math.sin(a) * (r - k)), 1, 1);
  }
}
function disc(cx, cy, r, c) { const g = A.ctx; g.fillStyle = c; for (let y = -r; y <= r; y++) { const hw = Math.round(Math.sqrt(r * r - y * y)); g.fillRect(Math.round(cx - hw), Math.round(cy + y), hw * 2 + 1, 1); } }

function nextRound(m) {
  m.round++;
  m.rt = Math.round(CONDUIT.tMin + Math.random() * (CONDUIT.tMax - CONDUIT.tMin));
  m.dur = CONDUIT.dur0 - CONDUIT.durStep * m.round;
  m.roundT = A.t + CONDUIT.gap; m.locked = false;
}

registerMinigame('conduit', {
  title: 'CONDUIT CORE', col: R.V[3],
  howto: 'TAP WHEN THE RING HITS THE TARGET. 12 ROUNDS, FASTER EACH TIME. 2 PERFECTS = A BETTER REWARD.',
  init(m) { m.round = -1; m.hits = 0; m.ringR = CONDUIT.r0; m.done = false; },
  preview(m, box) { const cx = A.W / 2, cy = box.y + 70; drawCore(m, cx, cy, 0.5); circle(cx, cy, 34, WHITE, 1, 3); circle(cx, cy, 40 + Math.round(Math.sin(A.t * 3) * 14), R.V[3], 2); },
  draw(m, box, dt, final) {
    const cx = A.W / 2, cy = box.y + 92;
    if (m.round < 0) nextRound(m);
    const live = !final && !m.done && A.t >= m.roundT;
    const k = live ? clamp((A.t - m.roundT) / m.dur, 0, 1) : 0;
    if (live) m.ringR = CONDUIT.r0 - (CONDUIT.r0 - CONDUIT.r1) * k;
    // charge glow grows with the tier
    const tier = conduitTier(m.hits);
    alpha(0.18, () => disc(cx, cy, 30 + tier * 4, R.V[1]));
    circle(cx, cy, CONDUIT.r0 + 2, UI.panelEdge, 1, 2);
    if (!m.done) {
      const near = Math.abs(m.ringR - m.rt) <= CONDUIT.tol;
      circle(cx, cy, m.rt + CONDUIT.tol, near && live ? R.G[2] : R.S[2], 1, 2);
      circle(cx, cy, m.rt, near && live ? WHITE : R.G[3], 1);
      circle(cx, cy, m.rt - CONDUIT.tol, near && live ? R.G[2] : R.S[2], 1, 2);
      if (live) { circle(cx, cy, Math.round(m.ringR), R.V[3], 2); circle(cx, cy, Math.round(m.ringR) + 2, R.V[1], 1); }
    }
    drawCore(m, cx, cy, tier / 5);
    // perfect flash ring
    if (m.hitT && A.t - m.hitT < 0.3) circle(cx, cy, Math.round(m.lastR + (A.t - m.hitT) * 80), R.G[3], 1);
    text(`ROUND ${Math.min(CONDUIT.rounds, m.round + 1)}/${CONDUIT.rounds}`, cx, box.y + 2, WHITE, { align: 'center' });
    // tier ladder: 6 rarities, lit up to the current one
    const ly = cy + CONDUIT.r0 + 10, lw = 22;
    for (let i = 0; i < 6; i++) {
      const x = Math.round(cx - 3 * lw + i * lw), on = i <= tier, col = RARITY[RARITIES[i].id];
      rect(x + 1, ly, lw - 2, 9, INK);
      rect(x + 2, ly + 1, lw - 4, 7, on ? col : UI.panelHi);
      if (i === tier && Math.floor(A.t * 4) % 2) rect(x + 2, ly + 1, lw - 4, 1, WHITE);
    }
    text(RARITIES[tier].name.toUpperCase(), cx, ly + 13, RARITY[RARITIES[tier].id], { align: 'center' });
    const toNext = tier >= 5 ? 0 : tier === 4 ? CONDUIT.rounds - m.hits : 2 - (m.hits % 2);
    text(tier >= 5 ? 'MYTHIC UNLOCKED' : `${toNext} MORE FOR ${RARITIES[tier + 1].name.toUpperCase()}`, cx, ly + 23, tier >= 5 ? R.R[3] : R.S[3], { align: 'center', outline: false });
    // pips: hits so far
    for (let i = 0; i < CONDUIT.rounds; i++) rect(Math.round(cx - 36 + i * 6), ly + 33, 4, 3, i < m.hits ? R.V[3] : UI.panelEdge);
    if (final || m.done) return;
    if (live && k >= 1 || live && m.ringR < m.rt - CONDUIT.tol - 0.5) return fail(m, cx, cy, 'TOO LATE');
    region(box.x, box.y, box.w, box.h, { onDown: () => tapRing(m, cx, cy) });
  },
});

function drawCore(m, cx, cy, p) {
  const pulse = Math.sin(A.t * 8) * 1.5;
  disc(cx, cy, Math.round(9 + p * 3 + pulse), R.V[1]);
  disc(cx, cy, Math.round(6 + p * 2 + pulse * 0.5), R.V[2]);
  disc(cx, cy, 3, R.V[3]);
  rect(cx - 1, cy - 1, 2, 2, WHITE);
  if (Math.random() < 0.3 + p) { const a = Math.random() * 6.28, r = 10 + Math.random() * 6; rect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), 1, 1, Math.random() < 0.5 ? R.V[3] : WHITE); }
}

function tapRing(m, cx, cy) {
  if (m.done || m.locked || A.t < m.roundT) return; // between rounds: ignored, never a miss
  m.locked = true;
  if (Math.abs(m.ringR - m.rt) <= CONDUIT.tol) {
    const before = conduitTier(m.hits);
    m.hits++; m.hitT = A.t; m.lastR = m.rt;
    A.sfx('perfect'); burst(m, cx, cy - m.rt, [R.G[3], WHITE, R.V[3]], 8, 50, 30);
    pop(m, cx, cy - m.rt - 8, 'PERFECT', R.G[3]);
    if (conduitTier(m.hits) > before) { A.sfx('tierup'); flash(R.V[3], 0.3); burst(m, cx, cy, [RARITY[RARITIES[conduitTier(m.hits)].id], WHITE], 20, 70, 0); }
    if (m.hits >= CONDUIT.rounds) { m.done = true; return done(m, true); }
    nextRound(m);
  } else fail(m, cx, cy, m.ringR > m.rt ? 'TOO EARLY' : 'TOO LATE');
}
function fail(m, cx, cy, why) {
  m.done = true;
  A.sfx('zapfail'); shake(3); flash(R.V[2], 0.4);
  burst(m, cx, cy, [R.V[3], R.V[2], WHITE], 20, 80, 0);
  done(m, false, why);
}
function done(m, all, why) {
  const tier = conduitTier(m.hits);
  finish(m, { ok: true, hits: m.hits, tier, label: all ? 'MYTHIC!' : RARITIES[tier].name.toUpperCase() + '!', sub: all ? 'ALL 12 PERFECT' : `${why}: ${m.hits} PERFECT` });
}

// demo/capture helper: tap when the ring is inside the window (miss = tap early on purpose)
export function conduitAuto(m, miss = false) {
  if (m.done || m.locked || A.t < m.roundT) return;
  if (miss ? m.ringR < m.rt + CONDUIT.tol + 6 : Math.abs(m.ringR - m.rt) <= CONDUIT.tol - 1) tapRing(m, A.W / 2, minigameBox().y + 16 + 92);
}
