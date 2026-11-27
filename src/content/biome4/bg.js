// Goblin Mines: rough rock with timber supports, mine-rail tracks receding into the floor, glowing crystals in the wall,
// hanging lanterns (live, LIGHTS.mines), a minecart silhouette. Door: a timber mine-shaft gate with iron bars and rails.
import { RAMPS, INK } from '../../gfx/palette.js';
import { BACKGROUNDS } from '../../gfx/bg.js';
import { mk, dith, vgrad, vignette, addDoors, DOOR_STYLES } from '../bkit/bg.js';

const R = RAMPS;

DOOR_STYLES.shaft = {
  frame: (x, y, w, h) => (y < 0 ? R.F[3] : (x < 0 || x >= w) ? (y % 9 === 4 ? R.F[1] : R.F[2]) : (x + y * 2) % 7 === 0 ? R.F[1] : R.F[2]),
  inside: (x, y, w, h) => {
    const d = Math.abs(x - w / 2 + 0.5) / (w / 2), l = (y / h) * 1.1 - d * 0.6;
    if (x % 6 === 2) return y % 17 === 3 ? R.S[3] : R.S[1];            // iron bars
    if (y % 14 === 9) return R.S[2];                                    // crossbar
    if (y > h - 7 && (x % 8 === 0 || y === h - 4)) return R.S[3];       // rails running in
    return l > 0.85 ? R.O[2] : l > 0.6 ? R.O[1] : l > 0.35 ? R.F[0] : l > 0.1 ? R.S[0] : INK;
  },
};

export function makeMines(W, L, seed = 7, opts = {}) {
  const b = mk(W, L, seed), { rnd, rect, px, g, FLOOR, PANEL } = b;
  // dark layered rock
  vgrad(b, 0, 0, W, FLOOR, [R.S[0], R.F[0], R.F[0], R.S[0]]);
  for (let i = 0; i < 60; i++) {
    const cx = rnd() * W, cy = rnd() * FLOOR, rw = 5 + rnd() * 16, rh = 2 + rnd() * 5, c = rnd() < 0.5 ? R.F[1] : R.S[1];
    for (let y = -rh; y <= rh; y++) { const hw = Math.round(rw * Math.sqrt(1 - (y / rh) ** 2)); for (let x = -hw; x <= hw; x++) if (((Math.round(cx + x) + Math.round(cy + y)) & 1) === 0) px(cx + x, cy + y, c); }
    if (rnd() < 0.4) rect(cx - rw, cy - rh, rw * 2, 1, R.F[2]);
  }
  // crystals jutting from the wall
  for (let i = 0; i < 5; i++) {
    const x = Math.round(W * [0.06, 0.2, 0.33, 0.68, 0.9][i] + (rnd() - 0.5) * 6), y = Math.round(FLOOR * (0.35 + rnd() * 0.4)), c = [R.B, R.V, R.T][i % 3], hgt = 6 + Math.floor(rnd() * 6);
    for (let k = 0; k < 3; k++) { const hh = hgt - k * 2, xx = x + k * 3 - 3; rect(xx, y - hh, 3, hh, c[1]); rect(xx, y - hh, 1, hh, c[2]); px(xx + 1, y - hh - 1, c[3]); px(xx + 1, y - hh + 1, WHITE_); }
    bands2(g, x + 2, y - 4, 12, c[2], 0.08);
  }
  addDoors(b, opts, 'shaft');
  // timber supports: two beams and a lintel
  for (const f of [0.31, 0.69]) { if (opts.doors === 2) continue; const x = Math.round(W * f); rect(x - 2, 10, 5, FLOOR - 10, R.F[1]); rect(x - 2, 10, 1, FLOOR - 10, R.F[2]); rect(x + 2, 10, 1, FLOOR - 10, R.F[0]); }
  rect(0, 7, W, 5, R.F[1]); rect(0, 7, W, 1, R.F[3]); rect(0, 11, W, 1, R.F[0]);
  for (let x = 8; x < W; x += 28) { rect(x, 12, 2, 2, R.S[3]); }
  b.g.globalAlpha = 0.25; rect(0, 12, W, 10, INK); b.g.globalAlpha = 1;
  // floor: packed dirt with rail tracks converging toward the back
  rect(0, FLOOR, W, PANEL - FLOOR, R.F[0]);
  rect(0, FLOOR, W, 1, INK);
  for (let y = FLOOR + 1; y < PANEL; y++) for (let x = 0; x < W; x++) { const n = Math.sin(x * 0.9 + y * 1.7 + seed) * Math.sin(x * 0.23 - y * 0.6); if (n > 0.8) px(x, y, R.F[1]); else if (n < -0.85) px(x, y, R.S[0]); }
  // rails: two tracks running to the viewer, with sleepers
  const railX = (y, side) => Math.round(W / 2 + side * (13 + (y - FLOOR) * 0.55));
  for (let y = FLOOR + 2; y < PANEL - 1; y++) {
    for (const s of [-1, 1]) { const x = railX(y, s); rect(x, y, 2, 1, R.S[3]); rect(x - 1, y, 1, 1, R.S[1]); }
    if ((y - FLOOR) % 7 === 3) rect(railX(y, -1) - 4, y, railX(y, 1) - railX(y, -1) + 10, 2, R.F[2]);
  }
  // a minecart silhouette off to one side + ore pile
  { const left = rnd() < 0.5, x = Math.round(W * (left ? 0.2 : 0.8)), y = FLOOR + 6; rect(x - 11, y - 8, 22, 8, R.S[1]); rect(x - 11, y - 8, 22, 1, R.S[3]); rect(x - 9, y - 10, 18, 2, R.G[1]); for (let i = 0; i < 5; i++) px(x - 8 + i * 4, y - 11 + (i % 2), i % 2 ? R.G[3] : R.G[2]); rect(x - 8, y, 4, 3, R.S[0]); rect(x + 4, y, 4, 3, R.S[0]); }
  // scattered ore chips
  for (let i = 0; i < 7; i++) { const x = Math.floor(rnd() * (W - 8)) + 4, y = FLOOR + 5 + Math.floor(rnd() * (PANEL - FLOOR - 12)); rect(x, y, 2, 1, R.S[2]); if (i % 3 === 0) px(x + 1, y - 1, [R.B[3], R.G[3], R.V[3]][i % 3]); }
  vignette(b, 5, 0.2);
  return b.cv;
}
const WHITE_ = '#f4efe6';
function bands2(g, cx, cy, r, c, a) { g.fillStyle = c; g.globalAlpha = a; for (let k = 0; k < 3; k++) { const rr = r - k * 3; for (let y = -rr; y <= rr; y++) { const hw = Math.round(Math.sqrt(rr * rr - y * y)); g.fillRect(cx - hw, cy + y, hw * 2, 1); } } g.globalAlpha = 1; }
BACKGROUNDS.mines = makeMines;
