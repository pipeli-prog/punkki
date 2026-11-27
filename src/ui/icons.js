// Item / skill / boon icon helpers.
import { drawSprite } from '../gfx/sprite.js';
import { ICON, SET_ICON } from '../art/sprites.js';
import { RAMPS, INK, WHITE, RARITY, UI } from '../gfx/palette.js';
import { RARITIES } from '../data/items.js';
import { CHARM_ICONS as CHARM_ICON } from '../meta/data.js';
import { A } from './kit.js';

export function itemIconName(it) {
  if (it.slot === 'weapon') return it.type;
  if (it.slot === 'charm') return ICON[CHARM_ICON[it.type]] ? CHARM_ICON[it.type] : 'charm';
  if (it.slot === 'skill') return ICON[it.type] ? it.type : 'book';
  if (it.set && SET_ICON[it.set]) return SET_ICON[it.set][it.slot];
  return it.slot;
}
// Draw an item icon with its bottom-centre at (cx, bottom).
export function itemIcon(ctx, it, cx, bottom, outline = true) {
  const rows = ICON[itemIconName(it)];
  if (rows) drawSprite(ctx, rows, cx, bottom, { outline });
}
export function iconRows(name) { return ICON[name]; }

// One item tile, used everywhere an item appears in a grid (bag, pickers, Forge selection).
// Rarity = 2 px top bar; equipped = bright corner brackets with a 2-frame shimmer (readable together with rarity).
// o: { sel, equipped, best, isNew, fill, hi }
export const EQUIP_COL = WHITE;
export function itemTile(ctx, it, x, y, s, o = {}) {
  const R = RAMPS, f = (c, xx, yy, w, h) => { ctx.fillStyle = c; ctx.fillRect(x + xx, y + yy, w, h); };
  const col = RARITY[RARITIES[it.r].id];
  f(INK, 0, 0, s, s);
  f(o.sel ? UI.panelEdge : o.fill || UI.panelHi, 1, 1, s - 2, s - 2);
  f(col, 1, 1, s - 2, 2);
  if (o.equipped) {
    const c = Math.floor(A.t * 2) % 2 ? EQUIP_COL : R.G[3];
    for (const [cx, cy, sx, sy] of [[1, 1, 1, 1], [s - 2, 1, -1, 1], [1, s - 2, 1, -1], [s - 2, s - 2, -1, -1]]) {
      ctx.fillStyle = c;
      ctx.fillRect(x + cx + (sx < 0 ? -3 : 0), y + cy, 4, 1); ctx.fillRect(x + cx, y + cy + (sy < 0 ? -3 : 0), 1, 4);
    }
    f(EQUIP_COL, 1, 1, s - 2, 1);
  }
  itemIcon(ctx, it, x + Math.floor(s / 2), y + s - 4);
  if (!o.equipped && o.best) { f(INK, s - 7, s - 8, 5, 6); f(R.M[3], s - 6, s - 6, 3, 1); f(R.M[3], s - 5, s - 7, 1, 4); }
  if (o.isNew) f(Math.floor(A.t * 3) % 2 ? WHITE : R.G[3], s - 5, 4, 2, 2);
}
