// 5x7 bitmap font, proportional (empty columns trimmed), uppercase only.
import { INK } from './palette.js';

const G = {
  A: '.###.|#...#|#...#|#####|#...#|#...#|#...#', B: '####.|#...#|#...#|####.|#...#|#...#|####.',
  C: '.###.|#...#|#....|#....|#....|#...#|.###.', D: '####.|#...#|#...#|#...#|#...#|#...#|####.',
  E: '#####|#....|#....|####.|#....|#....|#####', F: '#####|#....|#....|####.|#....|#....|#....',
  G: '.###.|#...#|#....|#.###|#...#|#...#|.####', H: '#...#|#...#|#...#|#####|#...#|#...#|#...#',
  I: '###|.#.|.#.|.#.|.#.|.#.|###', J: '..###|...#.|...#.|...#.|#..#.|#..#.|.##..',
  K: '#...#|#..#.|#.#..|##...|#.#..|#..#.|#...#', L: '#....|#....|#....|#....|#....|#....|#####',
  M: '#...#|##.##|#.#.#|#.#.#|#...#|#...#|#...#', N: '#...#|##..#|#.#.#|#..##|#...#|#...#|#...#',
  O: '.###.|#...#|#...#|#...#|#...#|#...#|.###.', P: '####.|#...#|#...#|####.|#....|#....|#....',
  Q: '.###.|#...#|#...#|#...#|#.#.#|#..#.|.##.#', R: '####.|#...#|#...#|####.|#.#..|#..#.|#...#',
  S: '.####|#....|#....|.###.|....#|....#|####.', T: '#####|..#..|..#..|..#..|..#..|..#..|..#..',
  U: '#...#|#...#|#...#|#...#|#...#|#...#|.###.', V: '#...#|#...#|#...#|#...#|#...#|.#.#.|..#..',
  W: '#...#|#...#|#...#|#.#.#|#.#.#|#.#.#|.#.#.', X: '#...#|#...#|.#.#.|..#..|.#.#.|#...#|#...#',
  Y: '#...#|#...#|.#.#.|..#..|..#..|..#..|..#..', Z: '#####|....#|...#.|..#..|.#...|#....|#####',
  0: '.###.|#...#|#..##|#.#.#|##..#|#...#|.###.', 1: '.#.|##.|.#.|.#.|.#.|.#.|###',
  2: '.###.|#...#|....#|...#.|..#..|.#...|#####', 3: '####.|....#|....#|.###.|....#|....#|####.',
  4: '...#.|..##.|.#.#.|#..#.|#####|...#.|...#.', 5: '#####|#....|####.|....#|....#|#...#|.###.',
  6: '.###.|#....|#....|####.|#...#|#...#|.###.', 7: '#####|....#|...#.|..#..|.#...|.#...|.#...',
  8: '.###.|#...#|#...#|.###.|#...#|#...#|.###.', 9: '.###.|#...#|#...#|.####|....#|....#|.###.',
  '.': '.|.|.|.|.|.|#', ',': '..|..|..|..|..|.#|#.', ':': '.|#|.|.|.|#|.', '!': '#|#|#|#|#|.|#',
  '?': '.###.|#...#|....#|...#.|..#..|.....|..#..', '/': '....#|....#|...#.|..#..|.#...|#....|#....',
  '-': '...|...|...|###|...|...|...', '+': '.....|..#..|..#..|#####|..#..|..#..|.....',
  '%': '##..#|##..#|...#.|..#..|.#...|#..##|#..##', "'": '#|#|.|.|.|.|.',
  '(': '.#|#.|#.|#.|#.|#.|.#', ')': '#.|.#|.#|.#|.#|.#|#.', x: '.....|.....|#...#|.#.#.|..#..|.#.#.|#...#',
  '·': '..|..|..|##|##|..|..', '>': '#..|.#.|..#|..#|..#|.#.|#..', '<': '..#|.#.|#..|#..|#..|.#.|..#', '#': '.#.#.|#####|.#.#.|.#.#.|.#.#.|#####|.#.#.',
};
const GLYPHS = {};
for (const [ch, s] of Object.entries(G)) GLYPHS[ch] = s.split('|');

export const FONT_H = 7;

export function textWidth(text, scale = 1) {
  let w = 0;
  for (const ch of text.toUpperCase()) w += (ch === ' ' ? 3 : (GLYPHS[ch]?.[0].length ?? 3)) + 1;
  return Math.max(0, w - 1) * scale;
}

function drawRaw(ctx, text, x, y, color, scale) {
  ctx.fillStyle = color;
  let cx = x;
  for (const ch of text.toUpperCase()) {
    const g = GLYPHS[ch];
    if (!g) { cx += 4 * scale; continue; }
    for (let r = 0; r < g.length; r++)
      for (let c = 0; c < g[r].length; c++)
        if (g[r][c] === '#') ctx.fillRect(cx + c * scale, y + r * scale, scale, scale);
    cx += (g[0].length + 1) * scale;
  }
}

// opts: align 'left'|'center'|'right', outline colour (or false), scale.
// Rendered strings are cached as small canvases (text is drawn every frame; this keeps it cheap on phones).
const cache = new Map();
function rendered(text, color, outline, scale, shadow) {
  const key = text + '\u0001' + color + '\u0001' + outline + '\u0001' + scale + '\u0001' + shadow;
  let c = cache.get(key);
  if (c) return c;
  if (cache.size > 1500) cache.clear();
  const w = textWidth(text, scale);
  c = document.createElement('canvas');
  c.width = Math.max(1, w + scale * 2); c.height = FONT_H * scale + scale * 2;
  const g = c.getContext('2d');
  if (outline) {
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]])
      drawRaw(g, text, scale + dx * scale, scale + dy * scale, outline, scale);
  } else if (shadow) drawRaw(g, text, scale, scale * 2, shadow, scale);
  drawRaw(g, text, scale, scale, color, scale);
  cache.set(key, c);
  return c;
}

export function drawText(ctx, text, x, y, color, { align = 'left', outline = INK, scale = 1, shadow = false } = {}) {
  text = String(text).toUpperCase();
  const w = textWidth(text, scale);
  x = Math.round(align === 'center' ? x - w / 2 : align === 'right' ? x - w : x);
  y = Math.round(y);
  ctx.drawImage(rendered(text, color, outline, scale, shadow), x - scale, y - scale);
  return w;
}
