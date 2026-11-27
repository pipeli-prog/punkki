// Void Rift: open starfield, nebula, a collapsing ringed singularity, floating rock islands, a cracked void-glass floor.
import { RAMPS, INK } from '../../gfx/palette.js';
import { BACKGROUNDS, bands } from '../../gfx/bg.js';
import { mk, dith, vgrad, vignette, addDoors } from '../bkit/bg.js';

const R = RAMPS;

export function makeRift(W, L, seed = 7, opts = {}) {
  const b = mk(W, L, seed), { rnd, rect, px, g, FLOOR, PANEL } = b;
  vgrad(b, 0, 0, W, FLOOR + 2, [INK, INK, R.V[0], R.V[0], R.B[0]]);
  // nebula clouds
  for (let i = 0; i < 4; i++) {
    const cx = rnd() * W, cy = 10 + rnd() * (FLOOR - 24), rx = 28 + rnd() * 26, ry = 8 + rnd() * 10, c = [R.V[1], R.B[1], R.V[2], R.B[0]][i];
    for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) { const d = (x * x) / (rx * rx) + (y * y) / (ry * ry); if (d < 1 && (((Math.round(cy + y) & 3) * 4 + (Math.round(cx + x) & 3)) < (1 - d) * 11 * (0.5 + rnd() * 0.5))) px(cx + x, cy + y, c); }
  }
  // stars
  for (let i = 0; i < 90; i++) {
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * (FLOOR - 2)), v = rnd();
    px(x, y, v < 0.6 ? R.W[2] : v < 0.8 ? R.B[3] : v < 0.93 ? R.V[3] : '#f4efe6');
    if (v > 0.95) { px(x - 1, y, R.W[1]); px(x + 1, y, R.W[1]); px(x, y - 1, R.W[1]); px(x, y + 1, R.W[1]); }
  }
  // singularity: black disc with a lensed accretion ring
  const sx = Math.round(W * (opts?.doors === 2 ? 0.5 : 0.78)), sy = Math.round(FLOOR * 0.28);
  bands(g, sx, sy, 22, R.V[2], 4, 0.16);
  for (let a = 0; a < 360; a += 3) { const r = a * Math.PI / 180, ex = sx + Math.cos(r) * 15, ey = sy + Math.sin(r) * 4.5; px(ex, ey, a % 9 < 3 ? R.O[3] : a % 9 < 6 ? R.G[3] : R.O[2]); px(ex, ey + 1, R.R[2]); }
  for (let y = -7; y <= 7; y++) { const hw = Math.round(Math.sqrt(49 - y * y)); rect(sx - hw, sy + y, hw * 2 + 1, 1, INK); }
  for (let a = 0; a < 180; a += 3) { const r = a * Math.PI / 180; px(sx + Math.cos(r) * 11, sy - 5 + Math.sin(r) * -6, R.G[3]); }
  addDoors(b, opts, 'void');
  // floating rock islands
  const island = (cx, cy, w, h, c) => {
    for (let y = 0; y < h; y++) {
      const hw = Math.round((w / 2) * (y < 3 ? 1 : Math.max(0.1, 1 - (y - 2) / h * 1.1)));
      rect(cx - hw, cy + y, hw * 2, 1, y === 0 ? R.S[3] : y < 3 ? R.S[2] : y % 3 === 0 ? R.S[0] : R.S[1]);
      if (y > 2 && rnd() < 0.5) px(cx - hw, cy + y, R.V[1]);
    }
    for (let i = 0; i < 3; i++) { const gx = cx - w / 2 + 3 + Math.floor(rnd() * (w - 6)); rect(gx, cy - 3, 1, 3, R.V[3]); px(gx, cy - 4, '#f4efe6'); }
  };
  const isl = opts?.doors === 2 ? [[0.06, 0.44, 22, 11], [0.94, 0.5, 20, 10], [0.5, 0.18, 18, 8]] : [[0.1, 0.4, 24, 12], [0.9, 0.52, 22, 11], [0.3, 0.16, 14, 7], [0.68, 0.14, 12, 6]];
  for (const [fx, fy, w, h] of isl) island(Math.round(W * fx), Math.round(FLOOR * fy), w, h);
  // floor: void glass platform, glowing cracks and a perspective grid
  rect(0, FLOOR, W, PANEL - FLOOR, R.S[0]); rect(0, FLOOR, W, 1, R.V[3]);
  vgrad(b, 0, FLOOR + 1, W, PANEL - FLOOR - 1, [R.V[0], R.S[0], R.S[0], INK]);
  for (let row = 0, y = FLOOR + 2; y < PANEL; row++, y += 5 + row * 2) rect(0, y, W, 1, R.V[1]);
  for (let i = -8; i <= 8; i++) { const xs = W / 2 + i * 6, xe = W / 2 + i * 22; for (let y = FLOOR + 1; y < PANEL; y++) { const f = (y - FLOOR) / (PANEL - FLOOR); px(xs + (xe - xs) * f, y, R.V[1]); } }
  for (let i = 0; i < 7; i++) { let x = rnd() * W, y = FLOOR + 3 + rnd() * (PANEL - FLOOR - 10); for (let k = 0; k < 8; k++) { px(x, y, R.V[3]); px(x + 1, y, R.V[2]); x += rnd() * 3 - 0.6; y += rnd() * 2 - 0.4; } }
  for (let i = 0; i < 10; i++) { const x = Math.floor(rnd() * W), y = FLOOR + 3 + Math.floor(rnd() * (PANEL - FLOOR - 8)); px(x, y, R.W[3]); }
  vignette(b, 4, 0.14);
  return b.cv;
}
BACKGROUNDS.rift = makeRift;
