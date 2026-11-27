// In-game toasts (DESIGN §15.2): a compact pixel banner that slides down from under the HUD strip, shows an icon,
// one line of text and a colour edge, holds ~1.6 s and slides back. Priority queue, one at a time.
// Never inside the top safe area (iOS draws the status bar there), never over the HUD counters, and it registers
// no hit region, so taps go straight through to the enemies below.
//   toast({ text, icon?: ICON name, item?: item (draws its icon), color?: rarity index, col?: css colour, pri?: 1-5 })
//   priorities: 5 boss warning · 4 level up / set complete · 3 set piece / skill · 2 loot · 1 gold / info
import { WHITE, INK, RARITY, RAMPS, UI } from '../gfx/palette.js';
import { drawText, textWidth } from '../gfx/font.js';
import { drawSprite } from '../gfx/sprite.js';
import { ICON } from '../art/sprites.js';
import { RARITIES } from '../data/items.js';
import { A, ease, fitText } from './kit.js';
import { itemIcon } from './icons.js';

const GROW = 0.16, HOLD = 1.6, SHRINK = 0.14, H = 13;
let queue = [], cur = null, seq = 0;

export function toast(t) {
  queue.push({ pri: 1, ...t, seq: seq++ });
  queue.sort((a, b) => b.pri - a.pri || a.seq - b.seq);
  if (queue.length > 6) queue.length = 6;
}
export const toastBusy = () => !!cur;
export function clearToasts() { queue = []; cur = null; }

export function updateToasts(dt) {
  if (!cur && queue.length) { cur = queue.shift(); cur.t = 0; A.sfx('toast'); }
  if (!cur) return;
  cur.t += dt;
  cur.hold = queue.length ? HOLD * 0.65 : HOLD;
  if (cur.t > GROW + cur.hold + SHRINK) cur = null;
}

export function drawToasts(ctx) {
  if (!cur) return;
  const { W, L } = A;
  const t = cur.t, hold = cur.hold;
  const k = t < GROW ? ease.out(t / GROW) : t < GROW + hold ? 1 : 1 - ease.in((t - GROW - hold) / SHRINK);
  const hasIcon = !!(cur.item || (cur.icon && ICON[cur.icon]));
  const maxText = W - 12 - (hasIcon ? 13 : 0) - 8;
  const s = fitText(cur.text, maxText);
  const w = textWidth(s) + (hasIcon ? 13 : 0) + 12;
  const x = Math.round(W / 2 - w / 2), top = L.FIELD;
  const y = top - H + Math.round((H + 1) * k);
  const col = cur.col || (cur.color != null ? (RARITY[RARITIES[cur.color]?.id] || WHITE) : RAMPS.G[3]);
  ctx.save();
  ctx.beginPath(); ctx.rect(0, top, W, H + 4); ctx.clip();
  ctx.fillStyle = INK; ctx.fillRect(x, y, w, H + 1);
  ctx.fillStyle = UI.panel; ctx.fillRect(x + 1, y, w - 2, H);
  ctx.fillStyle = col; ctx.fillRect(x + 1, y + H - 1, w - 2, 1); ctx.fillRect(x + 1, y, 1, H - 1); ctx.fillRect(x + w - 2, y, 1, H - 1);
  if (t < GROW + 0.12) { ctx.globalAlpha = 0.5; ctx.fillStyle = WHITE; ctx.fillRect(x + 1, y, w - 2, H - 1); ctx.globalAlpha = 1; }
  let tx = x + 6;
  const ty = y + 3;
  if (cur.item) { itemIcon(ctx, cur.item, tx + 4, ty + 8, false); tx += 13; }
  else if (hasIcon) { drawSprite(ctx, ICON[cur.icon], tx + 4, ty + 8, { outline: false }); tx += 13; }
  drawText(ctx, s, tx, ty, cur.color != null || cur.col ? col : WHITE, { outline: false });
  ctx.restore();
}
