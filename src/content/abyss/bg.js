// The Abyss background: two biome looks collaged together, then corrupted (violet cast, glitch rows, void cracks, watching
// eyes) and darkened with depth (opts.depth = Abyss room count). Door(s): corrupted arch.
import { RAMPS, INK } from '../../gfx/palette.js';
import { BACKGROUNDS } from '../../gfx/bg.js';
import { ABYSS } from '../../data/biomes.js';
import { mk, vignette, darken, addDoors, archPositions } from '../bkit/bg.js';

const R = RAMPS;
const LOOKS = ['frozen', 'sunken', 'forge', 'rift', 'cellar'];

export function makeAbyss(W, L, seed = 7, opts = {}) {
  const b = mk(W, L, seed + 31), { g, rnd, rect, px, FLOOR, PANEL } = b;
  const depth = opts.depth || ABYSS.depth || 0, dark = Math.min(0.78, depth / 110);
  const ia = Math.abs(seed) % LOOKS.length, ib = (ia + 1 + (Math.abs(seed) * 7 % (LOOKS.length - 1))) % LOOKS.length;
  const gen = n => (BACKGROUNDS[LOOKS[n]] || BACKGROUNDS.rift)(W, L, seed + n * 11, { doors: 0 });
  g.drawImage(gen(ia), 0, 0);
  // collage: 2-3 slabs of another biome, jagged edges
  const other = gen(ib);
  for (let i = 0; i < 2 + (seed & 1); i++) {
    const x0 = Math.floor(rnd() * (W - 40)), w = 24 + Math.floor(rnd() * 40);
    let jx = 0;
    for (let y = 0; y < FLOOR; y++) { jx = Math.max(-4, Math.min(4, jx + Math.round(rnd() * 3 - 1.5))); g.drawImage(other, x0 + jx, y, w, 1, x0 + jx, y, w, 1); }
  }
  // violet corruption cast, stronger toward the floor line
  g.globalAlpha = 0.34; rect(0, 0, W, PANEL, R.V[0]); g.globalAlpha = 0.14; rect(0, FLOOR - 20, W, 24, R.R[0]); g.globalAlpha = 1;
  // glitch rows
  for (let i = 0; i < 7; i++) {
    const y = Math.floor(rnd() * PANEL), h = 1 + Math.floor(rnd() * 4), dx = Math.round((rnd() - 0.5) * 16);
    g.drawImage(b.cv, 0, y, W, h, dx, y, W, h);
    if (rnd() < 0.4) { g.globalAlpha = 0.5; rect(0, y, W, 1, rnd() < 0.5 ? R.R[1] : R.V[2]); g.globalAlpha = 1; }
  }
  // void cracks
  for (let i = 0; i < 6; i++) {
    let x = rnd() * W, y = rnd() < 0.5 ? 0 : FLOOR + rnd() * (PANEL - FLOOR), dir = rnd() * 6.28;
    for (let k = 0; k < 26 + rnd() * 24; k++) { px(x, y, k % 5 === 0 ? R.R[2] : R.V[3]); px(x + 1, y, R.V[1]); dir += (rnd() - 0.5) * 1.1; x += Math.cos(dir) * 1.6; y += Math.sin(dir) * 1.6; }
  }
  // watching eyes in the dark
  for (let i = 0; i < 4; i++) { const x = Math.floor(rnd() * (W - 8)) + 3, y = Math.floor(rnd() * (FLOOR - 14)) + 4; rect(x, y, 2, 1, R.R[2]); rect(x + 4, y, 2, 1, R.R[2]); px(x, y, R.O[3]); px(x + 4, y, R.O[3]); }
  addDoors(b, opts, 'abyss');
  darken(b, dark * 0.8); vignette(b, 4 + Math.round(dark * 4), 0.16 + dark * 0.1);
  return b.cv;
}
BACKGROUNDS.abyss = makeAbyss;
