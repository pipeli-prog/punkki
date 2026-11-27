// Sprite compiler. Sprites are authored as rows of characters:
//   '.'            transparent
//   UPPERCASE      ramp letter (palette.RAMPS), auto-shaded: lit top edge, shaded bottom edge
//   lowercase      same ramp, flat dark tone (details, far limbs) — except solid chars below
//   k w e y        solid colours (palette.SOLIDS)
// Then a selective outline is added: each outline pixel takes the darkest tone of the ramp it touches.
// rasterize() is pure (works in Node, used by tools/icons.mjs); compile() turns it into a canvas.
import { RAMPS, SOLIDS, INK } from './palette.js';

function rampOf(ch) {
  if (ch === '.' || ch === undefined || ch === ' ') return null;
  if (SOLIDS[ch]) return '#';
  return ch.toUpperCase();
}

// -> { w, h, px: Array(w*h) of colour strings or null }
export function rasterize(rows, { outline = true, flip = false } = {}) {
  const h = rows.length, w = Math.max(...rows.map(r => r.length));
  const at = (x, y) => (y < 0 || y >= h || x < 0 || x >= w) ? '.' : (rows[y][flip ? w - 1 - x : x] ?? '.');
  const pad = outline ? 1 : 0;
  const W = w + pad * 2, H = h + pad * 2, px = new Array(W * H).fill(null);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const ch = at(x, y);
    if (ch === '.' || ch === ' ') continue;
    let col;
    if (SOLIDS[ch]) col = SOLIDS[ch];
    else if (ch === ch.toLowerCase()) col = RAMPS[ch.toUpperCase()][1];
    else {
      const r = rampOf(ch);
      const up = rampOf(at(x, y - 1)) === r, down = rampOf(at(x, y + 1)) === r;
      const down2 = rampOf(at(x, y + 2)) === r;
      col = RAMPS[r][!up ? 3 : !down ? 1 : !down2 ? 1 : 2];
      if (up && down && down2 && rampOf(at(x - 1, y)) !== r) col = RAMPS[r][3]; // lit left rim
    }
    px[(y + pad) * W + x + pad] = col;
  }
  if (outline) {
    for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) {
      if (at(x, y) !== '.' && at(x, y) !== ' ') continue;
      let best = null;
      for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
        const n = at(x + dx, y + dy);
        if (n === '.' || n === ' ') continue;
        const r = rampOf(n);
        best = (r === '#' || dy === -1) ? INK : (best ?? RAMPS[r][0]); // bottom edges always ink
      }
      if (best) px[(y + pad) * W + x + pad] = best;
    }
  }
  return { w: W, h: H, px };
}

const cache = new Map();
export function compile(rows, opts = {}) {
  const key = rows.join('\n') + !!(opts.outline ?? true) + !!opts.flip;
  let c = cache.get(key);
  if (c) return c;
  const r = rasterize(rows, opts);
  c = document.createElement('canvas');
  c.width = r.w; c.height = r.h;
  const g = c.getContext('2d');
  for (let i = 0; i < r.px.length; i++) if (r.px[i]) { g.fillStyle = r.px[i]; g.fillRect(i % r.w, (i / r.w) | 0, 1, 1); }
  cache.set(key, c);
  return c;
}

// Draw a compiled sprite with its bottom-centre at (x, y).
export function drawSprite(ctx, rows, x, y, opts = {}) {
  const c = compile(rows, opts);
  ctx.drawImage(c, Math.round(x - c.width / 2), Math.round(y - c.height));
  return c;
}

// A solid-colour silhouette of a sprite (hit flash, shadows, tints).
const tintCache = new Map();
export function tintOf(rows, color = '#fff', opts = {}) {
  const c = compile(rows, opts);
  let m = tintCache.get(c);
  if (!m) tintCache.set(c, m = new Map());
  if (m.has(color)) return m.get(color);
  const f = document.createElement('canvas');
  f.width = c.width; f.height = c.height;
  const g = f.getContext('2d');
  g.drawImage(c, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color; g.fillRect(0, 0, f.width, f.height);
  m.set(color, f);
  return f;
}
export const flashOf = (rows, opts = {}) => tintOf(rows, '#fff', opts);
