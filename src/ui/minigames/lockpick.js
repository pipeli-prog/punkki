// Lockpick: the lock shows its pin order once, then you repeat it before the timer runs out.
// Wrong pin = the pick slips: -time, red flash. Bigger grid = longer order, more time, better loot.
import { RAMPS, INK, WHITE, UI } from '../../gfx/palette.js';
import { A, rect, text, region, alpha, button, clamp, ease } from '../kit.js';
import { registerSfx, tone, noise } from '../../audio.js';
import { shake } from '../fx.js';
import { registerMinigame, begin, finish, cue, burst, pop, minigameBox } from './core.js';

const R = RAMPS;
export const LOCK = {
  sizes: [2, 3, 4], seq: [4, 6, 8], time: [7, 10, 14], penalty: [1.5, 1.5, 2], show: [0.42, 0.36, 0.32],
  names: ['SMALL LOCK 2x2', 'IRON LOCK 3x3', 'VAULT LOCK 4x4'],
};
const NOTES = [392, 440, 523, 587, 659, 784, 880, 1047];
NOTES.forEach((f, i) => registerSfx('pin' + i, () => { tone(f, f, 0.16, 'square', 0.12); tone(f * 2, f * 2, 0.08, 'triangle', 0.05, 0.02); }));
registerSfx('pickslip', () => { noise(0.12, 0.3, 2000); tone(300, 90, 0.18, 'sawtooth', 0.14); });
registerSfx('unlock', () => { tone(660, 660, 0.06, 'square', 0.15); tone(990, 990, 0.08, 'square', 0.15, 0.07); noise(0.08, 0.2, 3000, 0.05); tone(1320, 1320, 0.2, 'triangle', 0.12, 0.14); });

function setup(m, tier) {
  m.tier = tier;
  const n = LOCK.sizes[tier], cells = [...Array(n * n).keys()];
  for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [cells[i], cells[j]] = [cells[j], cells[i]]; }
  m.n = n; m.seq = cells.slice(0, LOCK.seq[tier]); m.pos = 0; m.mistakes = 0;
  m.timeMax = LOCK.time[tier]; m.timeLeft = m.timeMax; m.flash = {}; m.phase = 'watch';
}

function layout(m, box) {
  const n = m.n, gap = 4, cs = n === 2 ? 48 : n === 3 ? 34 : 26, tot = n * cs + (n - 1) * gap;
  const x0 = Math.round(box.x + box.w / 2 - tot / 2), y0 = Math.round(box.y + 52);
  return { cs, gap, x0, y0, tot, at: i => [x0 + (i % n) * (cs + gap), y0 + Math.floor(i / n) * (cs + gap)] };
}

function drawLock(m, box, lit = -1) {
  const lay = layout(m, box), { cs, x0, y0, tot } = lay;
  // lock body: iron plate with rivets + shackle on top (lifts when opened)
  const open = m.openT ? ease.out(clamp((A.t - m.openT) / 0.35, 0, 1)) : 0;
  const px = x0 - 8, py = y0 - 8, pw = tot + 16, ph = tot + 16;
  const sh = Math.round(open * 10), sw = Math.min(56, pw - 20);
  for (const s of [-1, 1]) { const sx = Math.round(box.x + box.w / 2 + s * sw / 2 - (s > 0 ? 6 : 0)); rect(sx, py - 22 - sh, 6, 24, INK); rect(sx + 1, py - 21 - sh, 4, 23, R.S[3]); rect(sx + 1, py - 21 - sh, 1, 23, R.W[3]); }
  rect(Math.round(box.x + box.w / 2 - sw / 2), py - 22 - sh, sw, 6, INK); rect(Math.round(box.x + box.w / 2 - sw / 2) + 1, py - 21 - sh, sw - 2, 4, R.S[3]); rect(Math.round(box.x + box.w / 2 - sw / 2) + 1, py - 21 - sh, sw - 2, 1, R.W[3]);
  rect(px, py, pw, ph, INK); rect(px + 1, py + 1, pw - 2, ph - 2, R.S[2]); rect(px + 1, py + 1, pw - 2, 1, R.S[3]); rect(px + 1, py + ph - 3, pw - 2, 2, R.S[1]);
  for (const [rx, ry] of [[3, 3], [pw - 5, 3], [3, ph - 6], [pw - 5, ph - 6]]) { rect(px + rx, py + ry, 2, 2, R.W[2]); rect(px + rx + 1, py + ry + 1, 1, 1, R.S[1]); }
  for (let i = 0; i < m.n * m.n; i++) {
    const [x, y] = lay.at(i);
    const done = m.phase === 'repeat' && m.seq.indexOf(i) >= 0 && m.seq.indexOf(i) < m.pos;
    const fl = m.flash[i] && A.t - m.flash[i].t < 0.25 ? m.flash[i].c : null;
    const on = lit === i;
    rect(x, y, cs, cs, INK);
    rect(x + 1, y + 1, cs - 2, cs - 2, fl || (on ? R.G[2] : done ? R.M[1] : UI.panelHi));
    rect(x + 1, y + 1, cs - 2, 1, fl ? WHITE : on ? R.G[3] : done ? R.M[2] : UI.panelEdge);
    // pin: brass stud with a keyhole slot; pushed in when done
    const cx = x + cs / 2, cy = y + cs / 2, pr = Math.max(3, Math.round(cs / 6));
    rect(cx - pr, cy - pr + (done ? 1 : 0), pr * 2, pr * 2, INK);
    rect(cx - pr + 1, cy - pr + 1 + (done ? 1 : 0), pr * 2 - 2, pr * 2 - 2, on ? WHITE : done ? R.M[3] : R.G[1]);
    rect(cx - 1, cy - pr + 2 + (done ? 1 : 0), 1, pr * 2 - 4, INK);
    if (on) alpha(0.35, () => rect(x - 2, y - 2, cs + 4, cs + 4, R.G[3]));
  }
  return lay;
}

registerMinigame('lockpick', {
  title: 'LOCKPICK', col: R.G[3],
  howto: 'WATCH THE PINS LIGHT UP, THEN TAP THEM IN THE SAME ORDER. A WRONG PIN COSTS TIME.',
  init(m) { m.pickSize = m.tier == null; setup(m, m.tier ?? 1); },
  preview(m, box) { drawLock(m, box, Math.floor(A.t * 2.5) % (m.n * m.n)); },
  intro(m, box) {
    if (!m.pickSize) return button(box.x + 6, box.y + 6, box.w - 12, 20, 'START', () => begin(m), { variant: 'gold' });
    // the player chooses the lock (bigger = longer order, better loot)
    const bw = Math.floor((box.w - 8) / 3);
    LOCK.sizes.forEach((n, i) => {
      button(box.x + i * (bw + 4), box.y + 6, bw, 20, `${n}x${n}`, () => { setup(m, i); begin(m); }, { variant: i === 2 ? 'gold' : i === 1 ? 'blue' : 'green' });
    });
  },
  draw(m, box, dt, final) {
    const t = A.t - m.tPlay;
    let lit = -1;
    if (m.phase === 'watch' && !final) {
      const step = LOCK.show[m.tier], lead = 0.7;
      const k = (t - lead) / step, i = Math.floor(k);
      if (t < lead) text('WATCH CLOSELY', A.W / 2, box.y + 4, R.G[3], { align: 'center' });
      else if (i < m.seq.length) {
        if (k - i < 0.75) { lit = m.seq[i]; if (cue(m, 'show' + i)) A.sfx('pin' + Math.min(7, i)); }
        text(`ORDER ${i + 1}/${m.seq.length}`, A.W / 2, box.y + 4, WHITE, { align: 'center' });
      } else { m.phase = 'repeat'; m.repeatT = A.t; A.sfx('warn'); }
    }
    if (m.phase === 'repeat' && !final) {
      m.timeLeft -= dt;
      const k = clamp(m.timeLeft / m.timeMax, 0, 1), bw = box.w - 20;
      text('REPEAT IT!', A.W / 2, box.y + 2, A.t - m.repeatT < 0.6 && Math.floor(A.t * 10) % 2 ? WHITE : R.G[3], { align: 'center' });
      rect(box.x + 10, box.y + 12, bw, 5, INK); rect(box.x + 11, box.y + 13, Math.round((bw - 2) * k), 3, m.timeLeft < 2 ? (Math.floor(A.t * 8) % 2 ? R.R[3] : R.R[2]) : R.G[2]);
      text(m.timeLeft.toFixed(1) + 'S', box.x + box.w - 10, box.y + 19, m.timeLeft < 2 ? R.R[3] : R.S[3], { align: 'right', outline: false });
      if (m.timeLeft < 2 && Math.floor(m.timeLeft * 4) !== m.lastTick) { m.lastTick = Math.floor(m.timeLeft * 4); A.sfx('tick'); }
      if (m.timeLeft <= 0) { m.phase = 'done'; finish(m, { ok: false, size: m.n, tier: m.tier, mistakes: m.mistakes, sub: 'THE LOCK JAMMED' }); }
    }
    if (m.win && A.t - m.openT > 0.55 && !final) finish(m, m.win);
    const lay = drawLock(m, box, lit);
    // progress pips
    const py = lay.y0 + lay.tot + 14, pw = m.seq.length * 6;
    m.seq.forEach((_, i) => rect(Math.round(A.W / 2 - pw / 2 + i * 6), py, 4, 4, i < m.pos ? R.M[3] : UI.panelEdge));
    if (m.mistakes) text(`SLIPS ${m.mistakes}`, A.W / 2, py + 8, R.R[3], { align: 'center', outline: false });
    if (m.phase !== 'repeat' || final) return;
    for (let i = 0; i < m.n * m.n; i++) {
      const [x, y] = lay.at(i), ii = i;
      region(x - 1, y - 1, lay.cs + 2, lay.cs + 2, { onDown: () => tapPin(m, ii, lay) });
    }
  },
});

function tapPin(m, i, lay) {
  if (m.phase !== 'repeat' || m.state !== 'play') return;
  const [x, y] = lay.at(i), cx = x + lay.cs / 2, cy = y + lay.cs / 2;
  const done = m.seq.indexOf(i) >= 0 && m.seq.indexOf(i) < m.pos;
  if (done) return; // already set: no penalty
  if (m.seq[m.pos] === i) {
    m.flash[i] = { t: A.t, c: R.M[3] };
    A.sfx('pin' + Math.min(7, m.pos));
    burst(m, cx, cy, [R.G[3], WHITE, R.M[3]], 6, 40, 60);
    m.pos++;
    if (m.pos >= m.seq.length) {
      m.phase = 'done'; m.openT = A.t; A.sfx('unlock');
      burst(m, A.W / 2, lay.y0 - 20, [R.G[3], WHITE, R.G[2]], 24, 80, 80);
      m.win = { ok: true, size: m.n, tier: m.tier, mistakes: m.mistakes, timeLeft: m.timeLeft, label: 'UNLOCKED!', sub: m.mistakes ? `${m.mistakes} SLIP${m.mistakes > 1 ? 'S' : ''}` : 'FLAWLESS!' };
    }
  } else {
    m.flash[i] = { t: A.t, c: R.R[2] };
    m.mistakes++;
    m.timeLeft -= LOCK.penalty[m.tier];
    A.sfx('pickslip'); shake(2);
    pop(m, cx, cy - 6, `-${LOCK.penalty[m.tier]}S`, R.R[3]);
  }
}

// demo/capture helper: tap the next pin (or a wrong one) like a player would
export function lockpickAuto(m, wrong = false) {
  if (m.phase !== 'repeat') return;
  const b = minigameBox(), box = { x: b.x + 4, y: b.y + 16, w: b.w - 8, h: b.h - 20 }, lay = layout(m, box);
  const want = m.seq[m.pos], i = wrong ? (want + 1) % (m.n * m.n) : want;
  tapPin(m, i, lay);
}
