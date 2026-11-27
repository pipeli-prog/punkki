// Biome 3 — view side (needs the DOM): sprites, background, ambience, candle lights, stairs, idle frames, death FX.
import '../common-a/view.js';
import './art.js';
import './bg.js';
import './ambient.js';
import './anim.js';
import './fx.js';
import './music.js';
import { RAMPS } from '../../gfx/palette.js';
import { LIGHTS, bands } from '../../gfx/bg.js';
import { STAIR_STYLE } from '../../ui/doors.js';
import { drawSprite } from '../../gfx/sprite.js';
import { PROP } from '../../art/sprites.js';
import { FACING } from '../../ui/fight.js';

const R = RAMPS;
FACING.add('skeleton');
PROP.candelabra = ['O.O.O', 'y.y.y', 'WWWWW', 'W.W.W', '.WWW.', '..W..', '..W..', '.WWW.'];
PROP.candle = ['.O.', '.y.', 'WWW', 'WWW', 'WwW'];

// cold room, warm candles: two candelabras at the walls plus a few floor candles. Every flame breathes on its own.
LIGHTS.crypt = (ctx, W, L, t, boost = 0) => {
  const ty = Math.round(L.FLOOR * 0.66);
  const gust = Math.max(0, 1 - ((t - (globalThis.__cryptGust || -9)) / 0.7));
  [Math.round(W * 0.1), Math.round(W * 0.9)].forEach((tx, i) => {
    const f = Math.sin(t * 7 + i * 2) * 0.5 + Math.sin(t * 19 + i) * 0.5;
    bands(ctx, tx, ty - 8, (36 + Math.round(f * 2)) * (1 - 0.4 * gust) + boost * 22, R.O[1], 4, 0.07 + boost * 0.04);
    bands(ctx, tx, ty - 8, (13 + Math.round(f)) * (1 - 0.4 * gust) + boost * 8, R.G[3], 2, 0.11 + boost * 0.05);
    drawSprite(ctx, PROP.candelabra, tx, ty);
    for (let k = -1; k <= 1; k++) { const fl = Math.floor(t * 11 + i * 3 + k * 5) % 3; ctx.fillStyle = fl === 0 ? R.G[3] : fl === 1 ? R.O[3] : R.O[2]; ctx.fillRect(tx + k * 2 - (fl === 2 ? 1 : 0), ty - 10 - (fl === 1 ? 1 : 0), 1, 1); }
  });
  // floor candles
  [[0.3, 0.2], [0.68, 0.46], [0.5, 0.85]].forEach(([fx, fy], i) => {
    const x = Math.round(W * fx), y = Math.round(L.FLOOR + 10 + (L.PANEL - L.FLOOR - 30) * fy);
    const f = Math.sin(t * 9 + i * 4);
    bands(ctx, x, y - 5, 10 + Math.round(f), R.O[2], 3, 0.06);
    drawSprite(ctx, PROP.candle, x, y);
    ctx.fillStyle = R.O[3]; ctx.fillRect(x - (f > 0.5 ? 1 : 0), y - 8, 1, 1);
  });
};
STAIR_STYLE.crypt = { wall: 'S', light: 'B', torch: PROP.candelabra, glow: [R.B[1], R.G[3]] };
