// Frozen Depths: ice-block cavern, aurora ribbons, icicles, snow floor with blue shadows. Cold, blue-white light.
import { RAMPS, INK } from '../../gfx/palette.js';
import { BACKGROUNDS } from '../../gfx/bg.js';
import { mk, dith, vgrad, vignette, addDoors, darken } from '../bkit/bg.js';

const R = RAMPS;

export function makeFrozen(W, L, seed = 7, opts = {}) {
  const b = mk(W, L, seed), { rnd, rect, px, g, FLOOR, PANEL } = b;
  vgrad(b, 0, 0, W, FLOOR, [R.B[0], R.B[0], R.S[1], R.S[1]]);
  // ice-block wall
  for (let row = 0, y = 0; y < FLOOR; row++, y += 8) {
    const off = (row % 2) * 8;
    for (let x = -off; x < W; x += 16) {
      const v = rnd();
      const base = v < 0.35 ? R.B[0] : v < 0.9 ? R.B[1] : R.B[2];
      rect(x + 1, y + 1, 15, 7, base);
      rect(x + 1, y + 1, 15, 1, v < 0.35 ? R.B[1] : R.B[2]);
      rect(x + 1, y + 7, 15, 1, R.B[0]);
      if (rnd() < 0.2) { const cx = x + 3 + Math.floor(rnd() * 9); px(cx, y + 3, R.W[3]); px(cx + 1, y + 4, R.W[2]); px(cx + 2, y + 5, R.B[3]); }
    }
  }
  // aurora ribbons across the upper wall (dithered, drifting colours)
  const ph = rnd() * 6;
  for (let band = 0; band < 3; band++) {
    const cols = [[R.T[2], R.T[3]], [R.V[2], R.B[3]], [R.T[1], R.V[3]]][band];
    for (let x = 0; x < W; x++) {
      const yc = 26 + band * 7 + Math.sin(x * 0.05 + ph + band) * 6 + Math.sin(x * 0.13 + band * 2) * 2;
      for (let dy = -5; dy <= 5; dy++) {
        const k = 1 - Math.abs(dy) / 5.5;
        const yy = Math.round(yc + dy);
        if (yy < 0 || yy >= FLOOR - 4) continue;
        if (((yy & 3) * 4 + (x & 3)) < k * 14 * 0.7) px(x, yy, dy < 0 ? cols[1] : cols[0]);
      }
    }
  }
  addDoors(b, opts, 'ice');
  // frozen pillars / crystal clusters on the sides
  for (const fx of [0.06, 0.94]) {
    const cx = Math.round(W * fx), h = FLOOR * 0.55;
    for (let i = 0; i < 3; i++) {
      const x = cx - 5 + i * 4, hh = h * (0.55 + (i === 1 ? 0.45 : 0.15 * i));
      for (let y = 0; y < hh; y++) { const w = Math.max(1, 3 - Math.floor((hh - y) / (hh / 3))); rect(x - Math.floor(w / 2), FLOOR - y, w + 1, 1, y > hh * 0.8 ? R.W[3] : R.B[2]); }
      rect(x, FLOOR - hh, 1, 2, R.W[3]);
    }
  }
  // dark rim at the ceiling, then icicles
  for (let i = 0; i < 4; i++) { g.globalAlpha = 0.22; rect(0, 0, W, 14 - i * 3, INK); }
  g.globalAlpha = 1;
  for (let x = 0; x < W; x++) {
    const len = Math.max(0, Math.floor(Math.sin(x * 0.4 + ph) * 2.5 + 2.5 + (x % 7 === 0 ? 3 + rnd() * 8 : 0) + (x % 3 === 0 ? 1 : 0)));
    for (let i = 0; i < len; i++) px(x, i, i === len - 1 ? R.W[3] : i < 2 ? R.B[2] : R.B[3]);
  }
  // snow floor: soft drifts, blue shadows, ice patches
  rect(0, FLOOR, W, PANEL - FLOOR, R.W[1]);
  rect(0, FLOOR, W, 1, INK);
  vgrad(b, 0, FLOOR + 1, W, PANEL - FLOOR - 1, [R.W[2], R.W[1], R.S[3], R.S[2]]); // grey-blue snow in shadow: enemies and numbers stay readable
  for (let i = 0; i < 9; i++) {
    const x = Math.floor(rnd() * W), y = FLOOR + 3 + Math.floor(rnd() * (PANEL - FLOOR - 8)), w = 10 + Math.floor(rnd() * 22);
    if (rnd() < 0.5) { rect(x, y, w, 1, R.B[3]); rect(x + 2, y + 1, w - 4, 1, R.W[1]); }       // blue drift shadow
    else { dith(b, x, y, w, 3, R.B[2], 0.5); rect(x + 1, y, w - 2, 1, R.B[3]); px(x + 3, y + 1, R.W[3]); }   // ice patch
  }
  for (let i = 0; i < 6; i++) { const x = Math.floor(rnd() * (W - 6)) + 3, y = FLOOR + 5 + Math.floor(rnd() * (PANEL - FLOOR - 14)); rect(x, y, 3, 1, R.W[3]); px(x + 1, y - 1, R.W[3]); }
  // snow banks along the wall base
  for (let x = 0; x < W; x++) { const h = Math.round(1.5 + Math.sin(x * 0.19 + ph) * 1.5 + Math.sin(x * 0.07) * 1); for (let i = 0; i < h; i++) px(x, FLOOR - 1 - i, i === h - 1 ? R.W[3] : R.W[2]); }
  darken(b, 0.14); // a touch dimmer than the raw ramps: the frozen biome sat much brighter than its neighbours
  vignette(b, 4, 0.17);
  return b.cv;
}
BACKGROUNDS.frozen = makeFrozen;
