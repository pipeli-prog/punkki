// Bone Crypt: cold blue-grey stone, tomb alcoves with sarcophagi, cobwebs, candles on the floor, bone piles.
// Light is candle-gold against moonlit blue (live candles = LIGHTS.crypt in view.js). Door: a bone/coffin gate.
import { RAMPS, INK } from '../../gfx/palette.js';
import { BACKGROUNDS } from '../../gfx/bg.js';
import { mk, dith, vgrad, vignette, addDoors, DOOR_STYLES } from '../bkit/bg.js';

const R = RAMPS;

DOOR_STYLES.coffin = {
  // a bone-white frame studded with skulls around a pitch-black passage with a cold blue breath
  frame: (x, y, w, h) => (y < 0 ? R.W[3] : (x * 3 + y) % 8 < 2 ? R.W[1] : (x + y * 2) % 5 === 0 ? R.S[1] : R.W[2]),
  inside: (x, y, w, h) => {
    const d = Math.abs(x - w / 2 + 0.5) / (w / 2), l = (y / h) * 1.1 - d * 0.7;
    if (y < 6 && (x % 4 === 1 || x % 4 === 2)) return R.W[2];                  // fangs of bone along the lintel
    if (x === Math.floor(w / 2) || x === Math.floor(w / 2) - 1) return l > 0.3 ? R.W[1] : R.S[0]; // coffin lid split
    return l > 0.9 ? R.B[2] : l > 0.6 ? R.B[1] : l > 0.3 ? R.V[0] : INK;
  },
};

export function makeCrypt(W, L, seed = 7, opts = {}) {
  const b = mk(W, L, seed), { rnd, rect, px, g, FLOOR, PANEL } = b;
  vgrad(b, 0, 0, W, FLOOR, [R.S[0], R.S[0], R.V[0], R.S[1]]);
  // tall stone blocks, bluish
  for (let row = 0, y = 0; y < FLOOR; row++, y += 9) {
    const off = (row % 2) * 9;
    for (let x = -off; x < W; x += 18) {
      const v = rnd();
      rect(x + 1, y + 1, 17, 8, v < 0.3 ? R.S[1] : R.S[2]);
      rect(x + 1, y + 1, 17, 1, v < 0.3 ? R.S[2] : R.S[3]);
      rect(x + 1, y + 8, 17, 1, R.S[0]);
      if (rnd() < 0.18) { const cx = x + 3 + Math.floor(rnd() * 11); px(cx, y + 3, R.S[0]); px(cx + 1, y + 4, R.S[0]); px(cx + 1, y + 5, R.S[0]); }
      if (rnd() < 0.05) rect(x + 2 + Math.floor(rnd() * 10), y + 3, 3, 2, R.M[0]);
    }
  }
  // tomb alcoves with sarcophagi in the side walls (arch openings holding stone coffins)
  for (const f of opts.doors === 2 ? [] : [0.19, 0.81]) {
    const cx = Math.round(W * f), aw = 26, ah = Math.round(FLOOR * 0.42), ay = FLOOR - ah - 8;
    for (let y = 0; y < ah; y++) { const r = aw / 2, dy = Math.max(0, r - y); const hw = Math.round(Math.sqrt(Math.max(0, r * r - dy * dy))); rect(cx - hw - 1, ay + y, hw * 2 + 2, 1, R.S[3]); rect(cx - hw, ay + y, hw * 2, 1, y < 3 ? R.S[0] : INK); }
    // sarcophagus
    rect(cx - 11, ay + ah - 12, 22, 10, R.S[2]); rect(cx - 11, ay + ah - 12, 22, 2, R.S[3]); rect(cx - 11, ay + ah - 3, 22, 1, R.S[0]);
    rect(cx - 7, ay + ah - 9, 14, 1, R.S[1]); px(cx, ay + ah - 8, R.W[2]); rect(cx - 1, ay + ah - 7, 3, 1, R.W[2]); rect(cx, ay + ah - 10, 1, 5, R.W[3]);
    rect(cx - 13, ay + ah - 2, 26, 2, R.S[3]);
    // cobweb in the arch corner
    for (let i = 0; i < 7; i++) { px(cx - aw / 2 + i, ay + 6 - i, R.W[1]); px(cx - aw / 2 + Math.floor(i / 2), ay + 7 + i, R.W[0]); }
  }
  addDoors(b, opts, 'coffin');
  // skull frieze across the top
  for (let x = 6; x < W - 4; x += 15) { rect(x, 4, 5, 4, R.W[2]); px(x + 1, 5, INK); px(x + 3, 5, INK); rect(x + 1, 7, 3, 1, R.W[1]); }
  b.g.globalAlpha = 0.26; rect(0, 0, W, 16, INK); b.g.globalAlpha = 1;
  // cobwebs hang from the ceiling corners
  for (const s of [-1, 1]) for (let i = 0; i < 14; i++) { const x = s < 0 ? i : W - 1 - i; for (let j = 0; j < 14 - i; j += 2) px(x, 9 + j + (i % 2), R.W[1]); }
  // floor: cracked flagstones, cooler than the cellar, with grave slabs
  rect(0, FLOOR, W, PANEL - FLOOR, R.S[0]);
  rect(0, FLOOR, W, 1, INK);
  for (let row = 0, y = FLOOR + 1; y < PANEL; row++, y += 6 + row * 2) {
    const off = (row * 11 + seed * 3) % 22, h = 5 + row * 2;
    for (let x = -off; x < W; x += 22) {
      const v = rnd();
      rect(x + 1, y + 1, 21, h, v < 0.3 ? R.S[0] : R.S[1]);
      rect(x + 1, y + 1, 21, 1, v < 0.3 ? R.S[1] : R.S[2]);
      if (rnd() < 0.2) { const cx = x + 4 + Math.floor(rnd() * 12); rect(cx, y + 2 + Math.floor(h / 2), 5, 1, R.S[0]); px(cx + 5, y + 3 + Math.floor(h / 2), R.S[0]); }
    }
  }
  // a grave slab and bones
  { const x = Math.round(W * (rnd() < 0.5 ? 0.34 : 0.62)), y = FLOOR + 14; rect(x, y, 14, 8, R.S[2]); rect(x, y, 14, 1, R.S[3]); rect(x + 6, y + 2, 2, 4, R.S[0]); rect(x + 4, y + 3, 6, 1, R.S[0]); }
  for (let i = 0; i < 5; i++) { const x = Math.floor(rnd() * (W - 12)) + 6, y = FLOOR + 6 + Math.floor(rnd() * (PANEL - FLOOR - 14)); rect(x, y, 5, 1, R.W[2]); px(x - 1, y - 1, R.W[3]); px(x + 5, y + 1, R.W[2]); if (rnd() < 0.4) { rect(x + 2, y + 2, 4, 3, R.W[2]); px(x + 3, y + 3, INK); px(x + 5, y + 3, INK); } }
  vignette(b, 5, 0.2);
  return b.cv;
}
BACKGROUNDS.crypt = makeCrypt;
