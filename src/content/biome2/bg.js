// Fungal Grotto: a damp cave of violet/teal rock, stalactites, giant glowing mushrooms, mossy floor with spore pools.
// Light is cool and bioluminescent (the live glow is LIGHTS.grotto in view.js). Door: a mushroom-cap gate.
import { RAMPS, INK } from '../../gfx/palette.js';
import { BACKGROUNDS } from '../../gfx/bg.js';
import { mk, dith, vgrad, vignette, addDoors, DOOR_STYLES } from '../bkit/bg.js';

const R = RAMPS;

DOOR_STYLES.mushroom = {
  // a giant spotted cap arching over a gill-lit passage
  frame: (x, y, w, h) => (y < 0 ? R.V[3] : (x * 3 + y * 2) % 9 < 2 ? R.W[3] : (x + y) % 4 === 0 ? R.V[1] : R.V[2]),
  inside: (x, y, w, h) => {
    const d = Math.abs(x - w / 2 + 0.5) / (w / 2), l = (y / h) * 1.15 - d * 0.55;
    if (y < 4 && x % 3 === 0) return R.T[1];                 // gills under the cap
    if ((x * 5 + y * 3) % 17 === 0 && l > 0.1) return R.T[3]; // drifting spores
    return l > 0.85 ? R.T[3] : l > 0.6 ? R.T[2] : l > 0.35 ? R.T[1] : l > 0.1 ? R.T[0] : INK;
  },
};

export function makeGrotto(W, L, seed = 7, opts = {}) {
  const b = mk(W, L, seed), { rnd, rect, px, g, FLOOR, PANEL } = b;
  // cave rock: vertical gradient, then irregular strata blobs
  vgrad(b, 0, 0, W, FLOOR, [R.V[0], R.V[0], R.S[0], R.T[0], R.T[0]]);
  for (let i = 0; i < 34; i++) {
    const cx = rnd() * W, cy = rnd() * FLOOR, rw = 8 + rnd() * 22, rh = 3 + rnd() * 6;
    const c = rnd() < 0.5 ? R.S[1] : R.V[1];
    for (let y = -rh; y <= rh; y++) { const hw = Math.round(rw * Math.sqrt(1 - (y / rh) ** 2)); for (let x = -hw; x <= hw; x++) if (((Math.round(cx + x) + Math.round(cy + y)) & 1) === 0 || Math.abs(y) < 1) px(cx + x, cy + y, c); }
  }
  // far giant mushrooms (silhouettes with glowing underside), placed away from the arch
  const far = [0.1, 0.27, 0.74, 0.9];
  for (const f of far) {
    const cx = Math.round(W * (f + (rnd() - 0.5) * 0.05)), sh = 22 + Math.round(rnd() * 16), cw = 14 + Math.round(rnd() * 10), top = FLOOR - sh;
    rect(cx - 2, top + 6, 5, sh - 6, R.V[0]); rect(cx - 2, top + 6, 1, sh - 6, R.V[1]);
    for (let y = 0; y < 8; y++) { const hw = Math.round(cw * Math.sqrt(Math.max(0, 1 - ((7 - y) / 8) ** 2))); rect(cx - hw, top + y - 2, hw * 2, 1, y < 2 ? R.V[2] : R.V[1]); }
    rect(cx - cw, top + 5, cw * 2, 2, R.T[2]); dith(b, cx - cw, top + 7, cw * 2, 3, R.T[1], 0.6);
    for (let i = 0; i < 4; i++) px(cx - cw + 3 + rnd() * (cw * 2 - 6), top + 1 + rnd() * 4, R.V[3]);
  }
  // stalactites
  for (let x = 2; x < W; x += 5 + Math.floor(rnd() * 7)) {
    const len = 4 + Math.floor(rnd() * 16);
    for (let i = 0; i < len; i++) { const hw = Math.max(0, Math.round((1 - i / len) * 3)); rect(x - hw, i, hw * 2 + 1, 1, i < 2 ? R.S[3] : i % 5 === 0 ? R.S[1] : R.S[2]); }
    px(x, len, R.T[3]);
  }
  b.g.globalAlpha = 0.28; rect(0, 0, W, 16, INK); b.g.globalAlpha = 0.2; rect(0, 0, W, 8, INK); b.g.globalAlpha = 1;
  addDoors(b, opts, 'mushroom');
  // cap overhang over each door: a big spotted mushroom cap
  for (const d of b.cv.doors) { rect(d.cx - 21, d.y - 6, 42, 2, R.V[3]); rect(d.cx - 23, d.y - 4, 46, 2, R.V[2]); for (let i = 0; i < 5; i++) rect(d.cx - 18 + i * 9, d.y - 5, 2, 1, R.W[3]); }
  // floor: mossy soil with dark mud patches
  rect(0, FLOOR, W, PANEL - FLOOR, R.F[0]);
  rect(0, FLOOR, W, 1, INK);
  for (let y = FLOOR + 1; y < PANEL; y++) {
    const k = (y - FLOOR) / (PANEL - FLOOR);
    for (let x = 0; x < W; x++) {
      const n = Math.sin(x * 0.17 + y * 0.31 + seed) + Math.sin(x * 0.05 - y * 0.2);
      if (n > 1.5 - k * 0.45) px(x, y, ((x + y) & 1) ? R.M[0] : R.F[0]);
      else if (n < -1.5) px(x, y, R.F[1]);
    }
  }
  // glowing puddles on the floor
  for (let i = 0; i < 3; i++) {
    const cx = 20 + rnd() * (W - 40), cy = FLOOR + 10 + rnd() * (PANEL - FLOOR - 26), rw = 7 + rnd() * 8;
    for (let y = -2; y <= 2; y++) { const hw = Math.round(rw * Math.sqrt(1 - (y / 2.6) ** 2)); rect(cx - hw, cy + y, hw * 2, 1, y === -2 ? R.T[2] : R.T[0]); }
    rect(cx - rw * 0.4, cy - 1, 2, 1, R.T[3]);
  }
  // small floor mushrooms and spore dots
  for (let i = 0; i < 9; i++) {
    const x = 6 + Math.floor(rnd() * (W - 12)), y = FLOOR + 3 + Math.floor(rnd() * (PANEL - FLOOR - 12)), c = rnd() < 0.5 ? R.T : R.B;
    rect(x, y, 1, 2, R.W[1]); rect(x - 1, y - 1, 3, 1, c[2]); px(x, y - 2, c[3]);
  }
  vignette(b, 4, 0.18);
  return b.cv;
}
BACKGROUNDS.grotto = makeGrotto;
