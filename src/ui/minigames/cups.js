// The Gambler's cups: watch the coin, follow the shuffle, pick the cup. Double or nothing, max 3 rounds,
// cash out after any win. Each round shuffles more and faster.
import { RAMPS, INK, WHITE, UI } from '../../gfx/palette.js';
import { fmt } from '../../data/balance.js';
import { drawSprite, compile } from '../../gfx/sprite.js';
import { ICON } from '../../art/sprites.js';
import { A, rect, text, region, alpha, button, clamp, ease } from '../kit.js';
import { registerSfx, tone, noise } from '../../audio.js';
import { shake } from '../fx.js';
import { registerMinigame, begin, finish, cue, burst, pop } from './core.js';

const R = RAMPS;
export const CUPS = { rounds: 3, swaps: [4, 6, 9], swapDur: [0.36, 0.28, 0.21] };
const CUP = [
  '....RRRRRR....',
  '...RRRRRRRR...',
  '...RrRRRRRR...',
  '..RRrRRRRRRR..',
  '..RRrRRRRRRR..',
  '..RRRRRRRRRR..',
  '.RRRrRRRRRRRR.',
  '.RRRrRRRRRRRR.',
  '.RRRRRRRRRRRR.',
  'GGGGGGGGGGGGGG',
  'gggggggggggggg',
];
registerSfx('cupslide', () => noise(0.06, 0.12, 2500));
registerSfx('cupup', () => tone(300, 600, 0.1, 'triangle', 0.12));

const slotX = (box, s) => Math.round(box.x + box.w / 2 + (s - 1) * 46);
const big = (rows, x, feet, k = 2) => { const c = compile(rows); A.ctx.drawImage(c, Math.round(x - c.width * k / 2), Math.round(feet - c.height * k), c.width * k, c.height * k); };

function newRound(m) {
  m.cups = [0, 1, 2]; // cup i sits in slot m.cups[i]
  m.ball = Math.floor(Math.random() * 3);
  m.swapList = [];
  for (let i = 0; i < CUPS.swaps[m.round]; i++) { const a = Math.floor(Math.random() * 3); let b = Math.floor(Math.random() * 2); if (b >= a) b++; m.swapList.push([a, b]); }
  m.phase = 'show'; m.phaseT = A.t; m.pick = -1;
}

registerMinigame('cups', {
  title: 'THE GAMBLER', col: R.G[3],
  howto: 'FOLLOW THE COIN UNDER THE CUPS. WIN: DOUBLE YOUR BET, THEN CASH OUT OR GO AGAIN (MAX 3 ROUNDS).',
  init(m) { m.round = 0; m.wins = 0; m.applied = 0; m.stake = m.stake || 0; newRound(m); },
  preview(m, box) { drawTable(m, box, 0); text(`BET ${fmt(m.stake)} GOLD`, A.W / 2, box.y + 8, R.G[3], { align: 'center' }); text(`WIN UP TO ${fmt(m.stake * 8)}`, A.W / 2, box.y + 18, R.S[3], { align: 'center', outline: false }); },
  draw(m, box, dt, final) {
    const t = A.t - m.phaseT, sw = CUPS.swapDur[m.round];
    let lift = [0, 0, 0], pos = m.cups.map(s => [slotX(box, s), 0]);
    const pot = m.stake * 2 ** m.wins;
    text(`ROUND ${m.round + 1}/${CUPS.rounds}`, A.W / 2, box.y + 2, WHITE, { align: 'center' });
    text(m.wins ? `POT ${fmt(pot)}` : `BET ${fmt(m.stake)}`, A.W / 2, box.y + 12, R.G[3], { align: 'center' });
    if (m.phase === 'show') {
      lift[m.ball] = t < 0.15 ? t / 0.15 : t < 1.0 ? 1 : Math.max(0, 1 - (t - 1.0) / 0.2);
      if (cue(m, 'up' + m.round)) A.sfx('cupup');
      if (t > 1.25) { m.phase = 'shuffle'; m.phaseT = A.t; }
    } else if (m.phase === 'shuffle') {
      const i = Math.min(m.swapList.length, Math.floor(t / sw)), k = (t - i * sw) / sw;
      for (let j = m.applied || 0; j < i; j++) { const [p, q] = m.swapList[j]; [m.cups[p], m.cups[q]] = [m.cups[q], m.cups[p]]; }
      m.applied = i;
      pos = m.cups.map(s => [slotX(box, s), 0]);
      if (i >= m.swapList.length) { m.phase = 'pick'; m.phaseT = A.t; }
      else {
        const [a, b] = m.swapList[i], e = ease.inOut(k);
        if (cue(m, `s${m.round}-${i}`)) A.sfx('cupslide');
        const xa = slotX(box, m.cups[a]), xb = slotX(box, m.cups[b]);
        pos[a] = [xa + (xb - xa) * e, -Math.sin(k * Math.PI) * 8];
        pos[b] = [xb + (xa - xb) * e, Math.sin(k * Math.PI) * 5];
      }
    } else if (m.phase === 'pick' || m.phase === 'reveal' || m.phase === 'decide') {
      if (m.phase !== 'pick') {
        const k = clamp(t / 0.2, 0, 1);
        lift[m.pick] = k;
        if (m.pick !== m.ball && t > 0.5) lift[m.ball] = clamp((t - 0.5) / 0.2, 0, 1);
      }
    }
    drawTable(m, box, 0, pos, lift);
    const ty = box.y + 150;
    if (m.phase === 'pick') {
      text('WHERE IS THE COIN?', A.W / 2, ty + 24, Math.floor(A.t * 3) % 2 ? WHITE : R.G[3], { align: 'center' });
      if (!final) m.cups.forEach((s, c) => region(slotX(box, s) - 22, box.y + 70, 44, 80, { onDown: () => pickCup(m, c, box) }));
    }
    if (m.phase === 'reveal' && t > 0.9) {
      if (m.pick === m.ball) {
        m.wins++;
        if (m.wins >= CUPS.rounds) return finish(m, { ok: true, wins: m.wins, cashed: true, payout: m.stake * 2 ** m.wins, label: 'JACKPOT!', sub: `x${2 ** m.wins} = ${fmt(m.stake * 2 ** m.wins)} GOLD` });
        m.phase = 'decide'; m.phaseT = A.t - 0.9;
      } else return finish(m, { ok: false, wins: m.wins, cashed: false, payout: 0, label: 'BUSTED', sub: m.wins ? `THE POT OF ${fmt(pot)} IS GONE` : 'THE HOUSE WINS' });
    }
    if (m.phase === 'decide' && !final) {
      text(`YOU WIN! POT ${fmt(m.stake * 2 ** m.wins)}`, A.W / 2, ty + 20, R.G[3], { align: 'center' });
      const bw = Math.floor((box.w - 12) / 2);
      button(box.x + 4, ty + 34, bw, 20, 'CASH OUT', () => finish(m, { ok: true, wins: m.wins, cashed: true, payout: m.stake * 2 ** m.wins, label: 'CASHED OUT', sub: `${fmt(m.stake * 2 ** m.wins)} GOLD` }), { variant: 'gold' });
      button(box.x + 8 + bw, ty + 34, bw, 20, `DOUBLE x${2 ** (m.wins + 1)}`, () => { m.round++; m.applied = 0; newRound(m); }, { variant: 'red' });
    }
  },
});

function pickCup(m, c, box) {
  if (m.phase !== 'pick') return;
  m.pick = c; m.phase = 'reveal'; m.phaseT = A.t; A.sfx('cupup');
  const x = slotX(box, m.cups[c]);
  if (c === m.ball) { A.sfx('coin'); burst(m, x, box.y + 120, [R.G[3], WHITE, R.G[2]], 16, 60, 80); pop(m, x, box.y + 84, 'x2', R.G[3]); }
  else { shake(2); A.sfx('deny'); }
}

function drawTable(m, box, _, pos = [0, 1, 2].map(s => [slotX(box, s), 0]), lift = [0, 0, 0]) {
  const cx = A.W / 2, fy = box.y + 130;
  // table: felt with a wooden rim
  rect(box.x + 2, fy - 2, box.w - 4, 18, INK); rect(box.x + 3, fy - 1, box.w - 6, 16, R.T[0]); rect(box.x + 3, fy - 1, box.w - 6, 1, R.T[1]);
  rect(box.x + 2, fy + 16, box.w - 4, 4, R.F[1]); rect(box.x + 2, fy + 16, box.w - 4, 1, R.F[3]);
  // coin under its cup (visible only when that cup is lifted)
  const bx = pos[m.ball][0];
  if (lift[m.ball] > 0.3) { big(ICON.coin, bx, fy + 8); if (Math.random() < 0.3) burst(m, bx + (Math.random() - 0.5) * 6, fy - 2, [R.G[3], WHITE], 1, 10, 0); }
  for (let c = 0; c < 3; c++) {
    const [x, dy] = pos[c], up = Math.round(ease.out(lift[c]) * 26);
    alpha(0.35, () => rect(Math.round(x) - 14, fy + 7, 28, 2, INK));
    big(CUP, x, fy + 9 - up + Math.round(dy));
  }
  void cx;
}
