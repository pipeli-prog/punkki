// Biome 4 — view side (needs the DOM): sprites, background, ambience, lantern lights, stairs, idle frames, death FX.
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

const R = RAMPS;
PROP.lantern = ['..SS..', '.SSSS.', 'SOOOOS', 'SOyyOS', 'SOyyOS', 'SOOOOS', '.SSSS.', '..SS..'];

// hanging lanterns that sway on their chains, warm orange light with a little ember drift
LIGHTS.mines = (ctx, W, L, t, boost = 0) => {
  [Math.round(W * 0.12), Math.round(W * 0.88)].forEach((tx, i) => {
    const sway = Math.round(Math.sin(t * 1.3 + i * 2) * 2), ty = Math.round(L.FLOOR * 0.5);
    const f = Math.sin(t * 5 + i * 3) * 0.5 + Math.sin(t * 13 + i) * 0.5;
    ctx.fillStyle = R.S[2]; ctx.fillRect(tx + Math.round(sway / 2), 12, 1, ty - 14);
    bands(ctx, tx + sway, ty, 42 + Math.round(f * 2) + boost * 24, R.O[1], 4, 0.08 + boost * 0.05);
    bands(ctx, tx + sway, ty, 15 + Math.round(f) + boost * 8, R.G[3], 2, 0.12 + boost * 0.06);
    drawSprite(ctx, PROP.lantern, tx + sway, ty + 8);
    if (Math.floor(t * 4 + i) % 5 === 0) { ctx.fillStyle = R.O[3]; ctx.fillRect(tx + sway + ((Math.floor(t * 9) % 3) - 1), ty + 10 + (Math.floor(t * 6) % 4), 1, 1); }
  });
};
STAIR_STYLE.mines = { wall: 'F', light: 'O', torch: PROP.lantern, glow: [R.O[2], R.G[3]] };
