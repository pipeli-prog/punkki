// Infernal Forge: basalt and riveted iron, hanging chains, anvils in alcoves, a lava channel under the wall, glowing grate floor.
import { RAMPS, INK } from '../../gfx/palette.js';
import { BACKGROUNDS } from '../../gfx/bg.js';
import { mk, dith, vgrad, vignette, addDoors } from '../bkit/bg.js';

const R = RAMPS;

export function makeForge(W, L, seed = 7, opts = {}) {
  const b = mk(W, L, seed), { rnd, rect, px, g, FLOOR, PANEL } = b;
  vgrad(b, 0, 0, W, FLOOR, [R.S[0], R.S[0], R.R[0], R.R[0]]);
  // riveted iron plates
  for (let row = 0, y = 0; y < FLOOR; row++, y += 12) {
    const off = (row % 2) * 10;
    for (let x = -off; x < W; x += 20) {
      const v = rnd();
      rect(x + 1, y + 1, 19, 11, v < 0.3 ? R.S[0] : R.S[1]);
      rect(x + 1, y + 1, 19, 1, R.S[2]); rect(x + 1, y + 11, 19, 1, INK);
      for (const [rx, ry] of [[3, 3], [17, 3], [3, 9], [17, 9]]) px(x + rx, y + ry, R.S[3]);
      if (rnd() < 0.25) dith(b, x + 2, y + 6, 16, 5, R.R[1], 0.4);   // heat stain from below
    }
  }
  // furnace glow rising from the lava channel
  for (let y = FLOOR - 30; y < FLOOR; y++) { const k = (y - (FLOOR - 30)) / 30; dith(b, 0, y, W, 1, R.O[1], k * 0.55); }
  // alcoves with anvils
  const alcove = (cx) => {
    const w = 22, h = 22, x = cx - w / 2, y = FLOOR - h - 6;
    rect(x - 2, y - 2, w + 4, h + 4, R.S[2]); rect(x, y, w, h, INK); dith(b, x, y + h * 0.4, w, h * 0.6, R.O[1], 0.55);
    rect(cx - 7, y + h - 5, 14, 2, R.S[3]); rect(cx - 5, y + h - 8, 10, 3, R.S[2]); rect(cx - 9, y + h - 9, 5, 2, R.S[3]); rect(cx - 3, y + h - 3, 6, 3, R.S[1]);
    px(cx, y + h - 9, R.O[3]); px(cx + 2, y + h - 10, R.G[3]);
  };
  addDoors(b, opts, 'forge');
  if (opts?.doors === 2) { alcove(Math.round(W * 0.5)); } else { alcove(Math.round(W * 0.17)); alcove(Math.round(W * 0.83)); }
  // chains
  for (const fx of [0.05, 0.36, 0.64, 0.95]) {
    if (opts?.doors !== 2 && Math.abs(fx - 0.5) < 0.15) continue;
    const x = Math.round(W * fx + (rnd() - 0.5) * 6), len = 10 + Math.floor(rnd() * 28);
    for (let y = 0; y < len; y++) { if (y % 4 < 2) { rect(x, y, 1, 1, R.S[3]); rect(x + 1, y, 1, 1, R.S[2]); } else { rect(x - 1, y, 1, 1, R.S[2]); rect(x + 2, y, 1, 1, R.S[1]); } }
    rect(x - 2, len, 6, 3, R.S[2]); rect(x - 1, len + 3, 4, 2, R.S[3]);
  }
  // ceiling soot
  for (let i = 0; i < 4; i++) { g.globalAlpha = 0.24; rect(0, 0, W, 16 - i * 4, INK); }
  g.globalAlpha = 1;
  // lava channel along the wall base
  const ly = FLOOR - 4;
  rect(0, ly, W, 5, R.O[1]);
  for (let x = 0; x < W; x++) { const k = Math.sin(x * 0.3 + seed) + Math.sin(x * 0.11); px(x, ly + 1, k > 0.8 ? R.G[3] : R.O[2]); px(x, ly + 2, k > 0 ? R.O[2] : R.O[3] ); if (k < -0.9) px(x, ly + 3, R.R[2]); }
  rect(0, ly - 1, W, 1, R.S[0]); rect(0, ly + 5, W, 1, INK);
  // floor: iron grate plates with glowing seams
  rect(0, FLOOR + 1, W, PANEL - FLOOR - 1, R.S[1]);
  vgrad(b, 0, FLOOR + 1, W, PANEL - FLOOR - 1, [R.R[0], R.S[0], R.S[1], R.S[1]]);
  for (let row = 0, y = FLOOR + 2; y < PANEL; row++, y += 6 + row * 2) {
    const h = 5 + row * 2, off = (row * 13 + seed * 3) % 24;
    for (let x = -off; x < W; x += 24) {
      rect(x + 1, y + 1, 23, h, rnd() < 0.3 ? R.S[0] : R.S[1]);
      rect(x + 1, y + 1, 23, 1, R.S[2]);
      for (let i = 0; i < 5; i++) rect(x + 3 + i * 4, y + 3, 2, Math.max(1, h - 3), INK);
      rect(x, y, 24, 1, R.O[0]); if (rnd() < 0.5) rect(x + 2 + Math.floor(rnd() * 14), y, 5, 1, R.O[1]);
      px(x + 2, y + 2, R.S[3]); px(x + 22, y + 2, R.S[3]);
    }
  }
  // scattered sparks / slag
  for (let i = 0; i < 6; i++) { const x = Math.floor(rnd() * (W - 6)) + 3, y = FLOOR + 6 + Math.floor(rnd() * (PANEL - FLOOR - 14)); rect(x, y, 2, 1, R.R[2]); px(x, y - 1, R.O[2]); }
  vignette(b, 4, 0.19);
  return b.cv;
}
BACKGROUNDS.forge = makeForge;
