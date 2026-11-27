// Shared background toolkit for content pack B (biomes 5-8, Abyss). View side.
// Every generator: (W, L, seed, opts = { doors: 1|2, depth }) => canvas (W x L.PANEL). The canvas carries `cv.doors`:
// [{ cx, x, y, w, h }] = the arch rectangle(s) in the back wall (1 = centre, 2 = left/right of centre), so the door
// layer can paint a real door into them. Door styles (ice gate, temple door, portcullis, rift portal, corrupted arch)
// are painted by drawArch(b, door, style) and exported as DOOR_STYLES for the door helper.
import { RAMPS, INK } from '../../gfx/palette.js';

const R = RAMPS;
export const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];

export function mk(W, L, seed = 7) {
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = L.PANEL;
  const g = cv.getContext('2d');
  let s = (seed * 7919 + 7) % 2147483647 || 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const px = (x, y, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), 1, 1); };
  const rect = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  return { cv, g, rnd, px, rect, W, L, FLOOR: L.FLOOR, PANEL: L.PANEL, seed };
}
// ordered dither fill: k 0..1 coverage
export function dith(b, x, y, w, h, c, k) {
  b.g.fillStyle = c;
  for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) if (BAYER[(y + yy) & 3][(x + xx) & 3] < k * 16) b.g.fillRect(x + xx, y + yy, 1, 1);
}
// vertical gradient from colour list (dithered between steps)
export function vgrad(b, x, y, w, h, cols) {
  const n = cols.length;
  for (let i = 0; i < n; i++) {
    const y0 = y + Math.floor(h * i / n), y1 = y + Math.floor(h * (i + 1) / n);
    b.rect(x, y0, w, y1 - y0, cols[i]);
    if (i < n - 1) for (let yy = 0; yy < 3; yy++) dith(b, x, y1 - 3 + yy, w, 1, cols[i + 1], (yy + 1) / 4);
  }
}
export function vignette(b, steps = 4, a = 0.16) {
  const { g, W, PANEL } = b;
  for (let i = 0; i < steps; i++) { g.globalAlpha = a; const m = 3 + i * 4; b.rect(0, 0, m, PANEL, INK); b.rect(W - m, 0, m, PANEL, INK); b.rect(0, PANEL - m, W, m, INK); }
  g.globalAlpha = 1;
}
export function darken(b, a, y = 0, h = b.PANEL) { b.g.globalAlpha = a; b.rect(0, y, b.W, h, INK); b.g.globalAlpha = 1; }

// ---------------------------------------------------------------- arches / doors
export const archSize = L => ({ w: 34, h: Math.round(L.FLOOR * 0.5) });
export function archPositions(W, L, n = 1) {
  const { w, h } = archSize(L);
  const cxs = n === 2 ? [Math.round(W * 0.3), Math.round(W * 0.7)] : [Math.round(W / 2)];
  return cxs.map(cx => ({ cx, w, h, x: cx - w / 2, y: L.FLOOR - h }));
}
const inArchR = (xx, yy, r) => { const dy = Math.max(0, r - yy); return Math.abs(xx - r + 0.5) <= Math.sqrt(Math.max(0, r * r - dy * dy)); };

// frame(xx, yy, edge) / inside(xx, yy, h, w) return a colour for frame / passage pixels (local coords, y down)
export const DOOR_STYLES = {
  ice: {
    frame: (x, y, w, h) => (y < 0 ? R.W[3] : (x + y) % 5 === 0 ? R.B[2] : (x * 3 + y) % 7 < 2 ? R.W[2] : R.B[3]),
    inside: (x, y, w, h) => {
      const d = Math.abs(x - w / 2 + 0.5) / (w / 2), l = (y / h) * 1.2 - d * 0.6;
      if (y < 5 && (x % 5) < 2 + (x % 3 ? 0 : 1)) return R.W[3];       // icicle teeth
      if (y < 9 && (x % 5) === 0) return R.W[2];
      return l > 0.85 ? R.B[3] : l > 0.6 ? R.B[2] : l > 0.35 ? R.B[1] : l > 0.1 ? R.B[0] : INK;
    },
  },
  temple: {
    frame: (x, y, w, h) => (y < 0 ? R.S[3] : (x < 0 || x >= w) && (y % 6 === 0) ? R.S[1] : (x + y * 2) % 9 === 0 ? R.T[1] : (x * 5 + y) % 11 === 0 ? R.T[2] : R.S[2]),
    inside: (x, y, w, h) => {
      const d = Math.abs(x - w / 2 + 0.5) / (w / 2), l = (y / h) * 1.5 - d * d * 0.8;
      const wave = Math.sin(y * 0.8 + x * 0.35) > 0.6;
      let c = l > 0.9 ? R.T[2] : l > 0.55 ? R.T[1] : l > 0.2 ? R.B[0] : INK;
      if (wave && l > 0.2) c = l > 0.55 ? R.T[3] : R.T[2];
      return c;
    },
  },
  forge: {
    frame: (x, y, w, h) => (y < 0 ? R.S[2] : (x % 6 === 0 && y % 6 === 2) ? R.O[2] : (x + y) % 4 === 0 ? R.S[0] : R.S[1]),
    inside: (x, y, w, h) => {
      const d = Math.abs(x - w / 2 + 0.5) / (w / 2), l = (y / h) * 1.2 + 0.25 - d * 0.5;
      const bar = x % 5 === 2 || (y % 14 === 6);
      if (bar) return y % 14 === 6 || (x % 5 === 2) ? R.S[0] : INK;
      return l > 0.95 ? R.O[3] : l > 0.7 ? R.O[2] : l > 0.45 ? R.O[1] : l > 0.2 ? R.R[0] : INK;
    },
  },
  void: {
    frame: (x, y, w, h) => ((x + y * 3) % 7 === 0 ? R.V[3] : (x + y) % 3 === 0 ? R.V[1] : R.V[2]),
    inside: (x, y, w, h) => {
      const cx = w / 2 - 0.5, cy = h * 0.55, dx = (x - cx), dy = (y - cy) * 0.6, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
      const sw = Math.sin(a * 3 + r * 0.55);
      if (r < 3) return '#f4efe6';
      if (r < 6) return sw > 0 ? R.V[3] : R.B[3];
      return sw > 0.3 ? R.V[2] : sw > -0.4 ? R.V[1] : r > 12 ? INK : R.V[0];
    },
  },
  abyss: {
    frame: (x, y, w, h) => ((x * 7 + y * 3) % 13 === 0 ? R.R[1] : (x + y) % 5 === 0 ? R.V[0] : R.S[0]),
    inside: (x, y, w, h) => {
      const d = Math.abs(x - w / 2 + 0.5) / (w / 2), l = (y / h) - d * 0.7;
      if ((x * 5 + y * 7) % 23 === 0 && l > 0) return R.R[2];
      return l > 0.6 ? R.V[1] : l > 0.35 ? R.V[0] : INK;
    },
  },
};

// Door leaves (the closed door / gate painted into the arch by the door layer, ui/doors.js paintDoor):
// leaf(ox, oy, w, h, dark) -> colour or null (see-through). ox/oy are leaf-local pixels. noHandle: no gold knob.
Object.assign(DOOR_STYLES.ice, { leaf: (ox, oy, w, h, dark) => {
  if (oy < 5 && ox % 4 < 2) return R.W[3];                                   // frost crust and icicles on the lintel
  if (oy === Math.round(h * 0.28) || oy === Math.round(h * 0.72)) return R.B[0];
  const plank = Math.floor(ox / 6);
  let c = ox % 6 === 0 ? R.B[0] : plank % 2 ? R.B[1] : R.B[2];
  if ((ox * 7 + oy * 3) % 11 === 0) c = R.W[3];                              // rime
  return dark && c === R.B[2] ? R.B[1] : c;
} });
Object.assign(DOOR_STYLES.temple, { leaf: (ox, oy, w, h, dark) => {
  const cx = Math.abs(ox - w / 2 + 0.5), cy = oy - h * 0.5;
  if (oy % 14 === 0) return R.S[0];
  if (cx < 1.2 && Math.abs(cy) < 8) return R.T[3];                          // carved glowing glyph
  if (Math.abs(cy) < 1.2 && cx < 6) return R.T[3];
  if (cx > w / 2 - 3) return R.S[1];
  return (ox * 3 + oy * 5) % 17 === 0 ? R.T[1] : ox % 8 === 0 ? R.S[1] : oy % 14 < 3 ? R.S[3] : dark ? R.S[1] : R.S[2];
} });
Object.assign(DOOR_STYLES.forge, { noHandle: true, leaf: (ox, oy, w, h, dark) => {
  const bar = ox % 5 === 2, cross = oy % 14 === 6 || oy % 14 === 7;
  if (bar || cross) return cross ? R.S[1] : (oy % 4 === 0 ? R.S[3] : R.S[2]);   // iron portcullis
  const k = oy / h;
  return k > 0.55 ? ((ox + oy) % 2 ? R.O[2] : R.O[1]) : k > 0.25 ? R.R[1] : R.R[0];  // furnace glow between the bars
} });
Object.assign(DOOR_STYLES.void, { noHandle: true, leaf: (ox, oy, w, h, dark) => {
  const cx = w / 2 - 0.5, cy = h * 0.55, dx = ox - cx, dy = (oy - cy) * 0.6, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
  if ((ox + oy) % 2 && r > 9) return null;                                   // see-through shimmer
  const sw = Math.sin(a * 3 + r * 0.55);
  return r < 3 ? R.W[3] : r < 6 ? (sw > 0 ? R.V[3] : R.B[3]) : sw > 0.3 ? R.V[2] : R.V[1];
} });
Object.assign(DOOR_STYLES.abyss, { leaf: (ox, oy, w, h, dark) => {
  if ((ox * 5 + oy * 7) % 19 === 0) return R.R[2];
  if (oy % 14 === 0) return INK;
  const plank = Math.floor(ox / 6);
  return ox % 6 === 0 ? INK : (plank + (oy > h / 2 ? 1 : 0)) % 2 ? R.V[0] : R.S[0];
} });

export function drawArch(b, d, style) {
  const S = DOOR_STYLES[style] || DOOR_STYLES.ice, { g } = b, r = d.w / 2;
  const put = (xx, yy, c) => { g.fillStyle = c; g.fillRect(d.x + xx, d.y + yy, 1, 1); };
  for (let yy = -3; yy < d.h; yy++) for (let xx = -3; xx < d.w + 3; xx++) {
    const inFrame = inArchR(xx + 3, yy + 3, r + 3), inHole = yy >= 0 && xx >= 0 && xx < d.w && inArchR(xx, yy, r);
    if (!inFrame) continue;
    put(xx, yy, inHole ? S.inside(xx, yy, d.w, d.h) : S.frame(xx, yy, d.w, d.h));
  }
  // threshold slab
  b.rect(d.x - 4, d.y + d.h, d.w + 8, 2, INK);
}
// paint 1 or 2 arches into a generator; returns the door list (and stores it on the canvas)
export function addDoors(b, opts, style) {
  const doors = archPositions(b.W, b.L, opts?.doors === 2 ? 2 : 1);
  for (const d of doors) drawArch(b, d, style);
  b.cv.doors = doors;
  return doors;
}
