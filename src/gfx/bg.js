// Backgrounds: registry of per-biome generators (rendered once per room seed to an offscreen canvas) + the
// live torches (drawTorches) shared by the dungeon biomes.
import { RAMPS, INK } from './palette.js';
import { drawSprite } from './sprite.js';
import { PROP } from '../art/sprites.js';
import { BIOMES } from '../data/biomes.js';

// Background registry: BACKGROUNDS[name] = (W, L, seed) => canvas (W × L.PANEL). Biomes pick one by name (biome.bg).
export const BACKGROUNDS = {};
export function makeBackground(biome, W, L, seed, opts = {}) {
  const name = opts.bg || BIOMES[biome]?.bg || 'cellar';
  return (BACKGROUNDS[name] || Object.values(BACKGROUNDS)[0])(W, L, seed, opts);
}

export function bands(ctx, cx, cy, r, color, steps, alpha) {
  ctx.fillStyle = color;
  for (let i = 0; i < steps; i++) {
    ctx.globalAlpha = alpha;
    const rr = r * (1 - i / steps);
    for (let y = -rr; y <= rr; y++) {
      const hw = Math.round(Math.sqrt(rr * rr - y * y));
      ctx.fillRect(Math.round(cx - hw), Math.round(cy + y), hw * 2, 1);
    }
  }
  ctx.globalAlpha = 1;
}

// Torches with flickering stepped light. t = seconds.
// boost 0..1 flares the torches (arrival in a fight room).
// Biomes can replace the torches (mushroom glow, candles, lanterns): biome.lights = 'name' → LIGHTS[name](ctx, W, L, t, boost).
export const LIGHTS = {};
export function drawTorches(ctx, W, L, t, boost = 0, biome = 1) {
  const lf = LIGHTS[BIOMES[biome]?.lights];
  if (lf) return lf(ctx, W, L, t, boost);
  const ty = Math.round((L.FLOOR) * 0.62);
  [Math.round(W * 0.12), Math.round(W * 0.88)].forEach((tx, i) => {
    const f = Math.sin(t * 9 + i * 2) * 0.5 + Math.sin(t * 23 + i) * 0.5;
    // stepped flicker: the light radius jumps between a few sizes like a real flame
    const step = Math.floor(t * 10 + i * 3) % 4 === 0 ? 2 : 0;
    bands(ctx, tx, ty - 6, 40 + Math.round(f * 2) + step + boost * 24, RAMPS.O[2], 4, 0.07 + boost * 0.05);
    bands(ctx, tx, ty - 6, 14 + Math.round(f) + boost * 8, RAMPS.G[3], 2, 0.12 + boost * 0.06);
    drawSprite(ctx, PROP.torch, tx, ty);
    // flame tip flicker
    const fl = Math.floor(t * 12 + i * 3) % 3;
    ctx.fillStyle = fl === 0 ? RAMPS.O[3] : fl === 1 ? RAMPS.G[3] : RAMPS.O[2];
    ctx.fillRect(tx - (fl === 2 ? 1 : 0), ty - 10 - (fl === 1 ? 1 : 0), 1, 1);
  });
}
