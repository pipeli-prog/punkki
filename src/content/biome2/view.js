// Biome 2 — view side (needs the DOM): sprites, background, ambience, lights, stairs, idle frames, death FX.
import '../common-a/view.js';
import './art.js';
import './bg.js';
import './ambient.js';
import './anim.js';
import './fx.js';
import './music.js';
import { RAMPS } from '../../gfx/palette.js';
import { LIGHTS } from '../../gfx/bg.js';
import { STAIR_STYLE } from '../../ui/doors.js';
import { bands } from '../../gfx/bg.js';
import { drawSprite } from '../../gfx/sprite.js';
import { PROP } from '../../art/sprites.js';

const R = RAMPS;
PROP.glowshroom = ['..TTT..', '.TTwTT.', 'TTTTTTT', 'tttttt.', '...W...', '...W...', '..WWW..'];

// two glowing mushroom clusters instead of torches: slow breathing glow, drifting spores
LIGHTS.grotto = (ctx, W, L, t, boost = 0) => {
  const ty = Math.round(L.FLOOR * 0.62);
  [Math.round(W * 0.12), Math.round(W * 0.88)].forEach((tx, i) => {
    const f = Math.sin(t * 2 + i * 2.2) * 0.5 + 0.5;
    bands(ctx, tx, ty - 4, 38 + Math.round(f * 3) + boost * 22, R.T[2], 4, 0.07 + boost * 0.05);
    bands(ctx, tx, ty - 4, 14 + Math.round(f * 2) + boost * 8, R.B[3], 2, 0.12 + boost * 0.06);
    drawSprite(ctx, PROP.glowshroom, tx, ty);
    ctx.fillStyle = f > 0.5 ? R.T[3] : R.B[3];
    ctx.fillRect(tx - 6 + Math.floor((t * 3 + i * 5) % 12), ty - 8 - Math.floor((t * 7 + i) % 6), 1, 1);
  });
};
STAIR_STYLE.grotto = { wall: 'V', light: 'T', torch: PROP.glowshroom, glow: [R.T[2], R.B[3]] };
