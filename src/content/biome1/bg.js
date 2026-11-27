// Mossy Cellar background generator (from the approved concept/combat.js), rendered once per room seed.
import { RAMPS, INK } from '../../gfx/palette.js';
import { BACKGROUNDS } from '../../gfx/bg.js';

const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];

function makeCellar(W, L, seed = 7, opts = {}) {
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = L.PANEL;
  const ctx = cv.getContext('2d');
  let s = seed * 7919 + 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const px = (x, y, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, 1, 1); };
  const rect = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const S = RAMPS.S, M = RAMPS.M, F = RAMPS.F;
  const TOP = 0, FLOOR = L.FLOOR, PANEL = L.PANEL;
  rect(0, TOP, W, PANEL - TOP, S[0]);
  // back wall bricks
  for (let row = 0, y = TOP; y < FLOOR; row++, y += 7) {
    const off = (row % 2) * 7;
    for (let x = -off; x < W; x += 14) {
      const v = rnd();
      rect(x + 1, y + 1, 13, 6, v < 0.2 ? S[1] : S[2]);
      rect(x + 1, y + 1, 13, 1, v < 0.2 ? S[2] : S[3]);
      rect(x + 1, y + 6, 13, 1, S[1]);
      if (rnd() < 0.15) { const cx = x + 3 + Math.floor(rnd() * 8); px(cx, y + 3, S[0]); px(cx + 1, y + 4, S[0]); }
      if (rnd() < 0.05) rect(x + 2 + Math.floor(rnd() * 8), y + 2, 3, 2, M[1]);
    }
  }
  // archway(s) leading deeper: one in the centre, two (left/right) at a choice point (ui/doors.js paints the doors)
  const aw = 34, ah = Math.round((FLOOR - TOP) * 0.5), ay = FLOOR - ah;
  const cxs = opts.doors === 2 ? [Math.round(W * 0.3), Math.round(W * 0.7)] : [Math.round(W / 2)];
  for (const cx of cxs) {
    for (let y = 0; y < ah + 3; y++) {
      const r = aw / 2 + 3, dy = Math.max(0, r - y);
      const hw = Math.round(Math.sqrt(Math.max(0, r * r - dy * dy)));
      rect(Math.round(cx - hw), ay - 3 + y, hw * 2, 1, S[3]);
    }
    for (let y = 0; y < ah; y++) {
      const r = aw / 2, dy = Math.max(0, r - y);
      const hw = Math.round(Math.sqrt(Math.max(0, r * r - dy * dy)));
      rect(Math.round(cx - hw), ay + y, hw * 2, 1, y < 4 ? S[0] : INK);
    }
    rect(cx - 3, ay - 5, 6, 5, S[3]); rect(cx - 2, ay - 4, 4, 3, S[2]);
    for (let i = 0; i < 3; i++) rect(cx - 10 + i * 2, FLOOR - 4 - i * 3, 20 - i * 4, 2, [S[1], S[0], '#120e1a'][i]);
  }
  cv.doors = cxs.map(cx => ({ cx, w: aw, h: ah, x: cx - aw / 2, y: ay }));
  const nearArch = x => cxs.some(cx => Math.abs(x - cx) < 22);
  // ceiling darkness
  for (let i = 0; i < 4; i++) { ctx.globalAlpha = 0.22; rect(0, TOP, W, 18 - i * 4, INK); }
  ctx.globalAlpha = 1;
  // moss from the ceiling and the floor line
  const ph = rnd() * 6;
  for (let x = 0; x < W; x++) {
    const len = Math.max(0, Math.floor(Math.sin(x * 0.21 + ph) * 3 + Math.sin(x * 0.07 + 1 + ph) * 4 + rnd() * 3));
    for (let i = 0; i < len; i++) px(x, TOP + i, i === len - 1 ? M[1] : i < 2 ? M[3] : M[2]);
    if (rnd() < 0.1 && !nearArch(x)) { const l = 2 + Math.floor(rnd() * 5); for (let i = 0; i < l; i++) px(x, FLOOR - 1 - i, i === l - 1 ? M[3] : M[2]); }
  }
  // hanging vines
  const vines = [0.27, 0.7, 0.78, 0.18, 0.6].slice(0, 2 + Math.floor(rnd() * 3));
  for (const f of vines) {
    const vx = Math.round(W * (f + (rnd() - 0.5) * 0.08));
    if (nearArch(vx)) continue;
    const l = 10 + Math.floor(rnd() * 22);
    for (let i = 0; i < l; i++) px(vx + Math.round(Math.sin(i * 0.5)), TOP + 4 + i, i % 4 === 0 ? M[3] : M[1]);
    rect(vx - 1, TOP + 4 + l, 3, 2, M[2]);
  }
  // floor: flagstones, rows get taller toward the viewer
  rect(0, FLOOR, W, PANEL - FLOOR, F[0]);
  rect(0, FLOOR, W, 1, INK);
  for (let row = 0, y = FLOOR + 1; y < PANEL; row++, y += 6 + row * 2) {
    const off = (row * 11 + seed * 3) % 20, h = 5 + row * 2;
    for (let x = -off; x < W; x += 20) {
      const v = rnd();
      rect(x + 1, y + 1, 19, h, v < 0.3 ? F[0] : F[1]);
      rect(x + 1, y + 1, 19, 1, v < 0.3 ? F[1] : F[2]);
      if (rnd() < 0.25) rect(x + 5 + Math.floor(rnd() * 8), y + 2 + Math.floor(h / 2), 4, 1, F[0]);
      if (rnd() < 0.12) px(x + 3 + Math.floor(rnd() * 14), y + 1, M[2]);
    }
  }
  // bones and pebbles
  for (let i = 0; i < 4; i++) {
    const x = Math.floor(rnd() * (W - 10)) + 5, y = FLOOR + 6 + Math.floor(rnd() * (PANEL - FLOOR - 14));
    if (rnd() < 0.5) { rect(x, y, 4, 1, RAMPS.W[1]); px(x - 1, y - 1, RAMPS.W[2]); px(x + 4, y + 1, RAMPS.W[1]); }
    else { rect(x, y, 2, 1, S[2]); px(x + 3, y + 1, S[1]); }
  }
  // edge vignette in flat steps
  for (let i = 0; i < 4; i++) {
    ctx.globalAlpha = 0.18;
    const m = 3 + i * 4;
    rect(0, TOP, m, PANEL - TOP, INK); rect(W - m, TOP, m, PANEL - TOP, INK);
    rect(0, PANEL - m, W, m, INK);
  }
  ctx.globalAlpha = 1;
  return cv;
}

BACKGROUNDS.cellar = makeCellar;
