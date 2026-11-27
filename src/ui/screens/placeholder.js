// Shared "coming soon" panel for screens that are not built yet (Forge, Shop). Replace freely.
import { RAMPS, INK, WHITE, UI } from '../../gfx/palette.js';
import { compile } from '../../gfx/sprite.js';
import { ICON } from '../../art/sprites.js';
import { A, rect, text, icon, region, alpha, panel, button, wrap, fitText, textBox } from '../kit.js';

const R = RAMPS;

export function bigIcon(name, cx, bottom, k = 2) {
  const c = compile(ICON[name]);
  A.ctx.drawImage(c, Math.round(cx - c.width * k / 2), Math.round(bottom - c.height * k), c.width * k, c.height * k);
}

export function drawComingSoon(p, bg) {
  const { W, L, ctx } = A;
  ctx.drawImage(bg, 0, 0);
  alpha(0.8, () => rect(0, 0, W, L.TABS, INK));
  const pw = W - 20, x = 10, ph = 166, y = Math.round(L.FIELD + (L.TABS - L.FIELD - ph) / 2);
  panel(x, y, pw, ph, { fill: UI.panel, top: p.col });
  const b = Math.round(Math.sin(A.t * 2) * 2);
  bigIcon(p.icon, W / 2, y + 44 + b, 3);
  text(p.title, W / 2, y + 52, p.col, { align: 'center', scale: 2 });
  text('COMING SOON', W / 2, y + 72, WHITE, { align: 'center' });
  textBox(p.body, x + 8, y + 86, pw - 16, ph - 86 - 26, R.S[3], { align: 'center' });
  textBox(p.hint, x + 8, y + ph - 21, pw - 16, 16, R.G[2], { align: 'center' });
}

