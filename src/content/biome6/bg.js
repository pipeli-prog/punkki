// Sunken Temple: flooded stone hall, pillars with sea moss, light shafts from a rippling surface, coral on a sandy floor.
import { RAMPS, INK } from '../../gfx/palette.js';
import { BACKGROUNDS } from '../../gfx/bg.js';
import { mk, dith, vgrad, vignette, addDoors } from '../bkit/bg.js';

const R = RAMPS;

export function makeSunken(W, L, seed = 7, opts = {}) {
  const b = mk(W, L, seed), { rnd, rect, px, g, FLOOR, PANEL } = b;
  vgrad(b, 0, 0, W, FLOOR, [R.T[0], R.B[0], R.B[0], R.S[0]]);
  // big carved blocks
  for (let row = 0, y = 6; y < FLOOR; row++, y += 11) {
    const off = (row % 2) * 12;
    for (let x = -off; x < W; x += 24) {
      const v = rnd();
      rect(x + 1, y + 1, 23, 10, v < 0.3 ? R.B[0] : R.S[1]);
      rect(x + 1, y + 1, 23, 1, R.S[2]); rect(x + 1, y + 10, 23, 1, R.S[0]);
      if (rnd() < 0.3) { const cx = x + 3 + Math.floor(rnd() * 16); rect(cx, y + 4, 3, 1, R.T[1]); px(cx + 1, y + 5, R.T[1]); }
      if (rnd() < 0.18) { dith(b, x + 2, y + 2, 10, 4, R.T[0], 0.6); }
    }
  }
  // carved frieze band
  rect(0, 4, W, 3, R.S[2]); for (let x = 0; x < W; x += 6) { rect(x + 1, 4, 3, 1, R.S[3]); px(x + 2, 5, R.T[2]); }
  addDoors(b, opts, 'temple');
  // pillars
  const pillar = (cx, w, c0) => {
    const top = 8;
    rect(cx - w / 2 - 2, top, w + 4, 4, R.S[3]); rect(cx - w / 2 - 2, top + 4, w + 4, 1, INK);
    for (let y = top + 5; y < FLOOR; y++) {
      rect(cx - w / 2, y, w, 1, R.S[1]); rect(cx - w / 2, y, 2, 1, R.S[3]); rect(cx + w / 2 - 2, y, 2, 1, R.S[0]);
      if ((y - top) % 9 === 0) rect(cx - w / 2, y, w, 1, R.S[0]);
    }
    for (let y = FLOOR - 26; y < FLOOR; y++) for (let x = cx - w / 2; x < cx + w / 2; x++) if (rnd() < (y - (FLOOR - 26)) / 36) px(x, y, rnd() < 0.5 ? R.T[1] : R.T[2]);
    rect(cx - w / 2 - 2, FLOOR - 4, w + 4, 4, R.S[2]);
  };
  pillar(Math.round(W * 0.09), 9, 0); pillar(Math.round(W * 0.91), 9, 0);
  if (opts?.doors !== 2) { pillar(Math.round(W * 0.27), 7, 0); pillar(Math.round(W * 0.73), 7, 0); }
  // light shafts from the surface (dithered diagonal beams)
  for (let i = 0; i < 4; i++) {
    const x0 = Math.round(W * (0.14 + i * 0.22 + (rnd() - 0.5) * 0.06)), wd = 10 + Math.floor(rnd() * 8);
    for (let y = 0; y < FLOOR + 14; y++) {
      const k = 1 - y / (FLOOR + 14), xs = x0 + Math.round(y * 0.35);
      for (let x = 0; x < wd; x++) if (((y & 3) * 4 + ((xs + x) & 3)) < k * 8) px(xs + x, y, x < 3 ? R.T[3] : R.T[2]);
    }
  }
  // surface ripple
  for (let x = 0; x < W; x++) { const y = 2 + Math.round(Math.sin(x * 0.3) * 1.2); px(x, y, R.T[3]); if (x % 3 === 0) px(x, y + 1, R.B[3]); }
  g.globalAlpha = 0.3; rect(0, 0, W, 2, INK); g.globalAlpha = 1;
  // floor: wet sandstone slabs with caustic lines
  rect(0, FLOOR, W, PANEL - FLOOR, R.F[1]); rect(0, FLOOR, W, 1, INK);
  vgrad(b, 0, FLOOR + 1, W, PANEL - FLOOR - 1, [R.S[1], R.S[1], R.F[1], R.F[2]]);
  for (let row = 0, y = FLOOR + 1; y < PANEL; row++, y += 6 + row * 2) {
    const off = (row * 9 + seed * 5) % 22;
    for (let x = -off; x < W; x += 22) { rect(x + 1, y + 1, 21, 1, R.S[2]); rect(x, y + 1, 1, 6 + row * 2, R.S[0]); }
  }
  for (let i = 0; i < 14; i++) { const x = Math.floor(rnd() * W), y = FLOOR + 3 + Math.floor(rnd() * (PANEL - FLOOR - 8)); const w = 5 + Math.floor(rnd() * 8); rect(x, y, w, 1, R.T[2]); px(x + 2, y + 1, R.T[3]); }
  // coral and shells
  const coral = (x, y, kind) => {
    const col = kind ? R.P : R.O; const h = 6 + Math.floor(rnd() * 8);
    for (let i = 0; i < 3; i++) { const bx = x + (i - 1) * 3, bh = h - Math.abs(i - 1) * 3; for (let yy = 0; yy < bh; yy++) rect(bx, y - yy, 2, 1, yy > bh - 3 ? col[3] : yy > bh / 2 ? col[2] : col[1]); if (kind) { px(bx - 1, y - bh + 2, col[2]); px(bx + 2, y - bh + 3, col[2]); } }
    rect(x - 4, y, 9, 1, R.F[0]);
  };
  coral(Math.round(W * 0.06), FLOOR + 8, 0); coral(Math.round(W * 0.95), FLOOR + 12, 1); coral(Math.round(W * 0.2), PANEL - 8, 1); coral(Math.round(W * 0.82), PANEL - 6, 0);
  for (let i = 0; i < 5; i++) { const x = Math.floor(rnd() * (W - 8)) + 4, y = FLOOR + 6 + Math.floor(rnd() * (PANEL - FLOOR - 12)); rect(x, y, 3, 2, R.P[3]); px(x + 1, y, R.P[2]); }
  // sea-green haze at depth
  g.globalAlpha = 0.14; rect(0, 0, W, PANEL, R.B[0]); g.globalAlpha = 1;
  vignette(b, 4, 0.17);
  return b.cv;
}
BACKGROUNDS.sunken = makeSunken;
