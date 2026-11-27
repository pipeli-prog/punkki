// The Merchant (view): in a merchant room (phase view) and from the Shop (modal 'merchant', A.openMerchant()).
// Goods as cards (hold to buy), SOLD OUT stamps, restock countdown, investment panel, locked silhouette.
import { RAMPS, INK, WHITE, UI, RARITY } from '../../../gfx/palette.js';
import { compile, drawSprite } from '../../../gfx/sprite.js';
import { ENEMY, ICON } from '../../../art/sprites.js';
import { RARITIES } from '../../../data/items.js';
import { fmt } from '../../../data/balance.js';
import { A, rect, text, region, alpha, panel, button, fitText, textBox, clamp, ease, icon } from '../../../ui/kit.js';
import { registerPhaseView, registerModal } from '../../../ui/screens/registry.js';
import { onFx, spark, flash, banner, floatText } from '../../../ui/fx.js';
import { registerSfx, tone } from '../../../audio.js';
import { GOODS, goodPrice, buyGood, invest, investCost, restock, roomsToRestock, merchantUnlocked, leaveMerchant, MERCH } from '../merchant.js';
import { CONSUMABLES } from '../belt.js';
import { M, canSpend } from '../common.js';

const R = RAMPS;
const HOLD = 0.45;
const ui = { hold: null, msg: null, msgT: 0, open: 0 };
registerSfx('kaching', () => { tone(1320, 1320, 0.06, 'square', 0.12); tone(1760, 1760, 0.12, 'square', 0.12, 0.06); });
const say = s => { ui.msg = s; ui.msgT = A.t; };

function merchantSprite(x, feet, sc = 2) {
  const c = compile(ENEMY.merchant), bob = Math.round(Math.sin(A.t * 2.2) * 1);
  A.ctx.drawImage(c, Math.round(x - c.width * sc / 2), feet - c.height * sc + bob, c.width * sc, c.height * sc);
}

export function drawMerchant(box, inRun) {
  const G = A.game, pr = G.profile, ms = M(pr).merchant, { x, y, w, h } = box;
  if (!merchantUnlocked(pr)) {
    alpha(0.25, () => merchantSprite(x + w / 2, y + 90, 3));
    icon('lock', x + w / 2, y + 112, { outline: false });
    return;
  }
  if (!ms.stock.length || roomsToRestock(pr) <= 0) restock(G, !ms.stock.length);
  // header: merchant + speech + restock countdown
  merchantSprite(x + 18, y + 34, 2);
  const greet = ui.msg && A.t - ui.msgT < 2 ? ui.msg : inRun ? 'FINE WARES, TRAVELER!' : 'BACK FOR MORE?';
  panel(x + 38, y + 2, w - 40, 15, { fill: UI.panelHi });
  rect(x + 36, y + 9, 3, 2, UI.panelHi);
  text(fitText(greet, w - 46), x + 42, y + 6, WHITE, { outline: false });
  const left = roomsToRestock(pr);
  icon('clock', x + 46, y + 29, { outline: false });
  text(String(left), x + 53, y + 21, left <= 2 ? R.R[3] : left <= 5 ? R.O[3] : R.S[3], { outline: false });
  // goods grid: 2 columns
  const cw = Math.floor((w - 4) / 2), ch = 32, gy = y + 38;
  ms.stock.forEach((s, i) => {
    const g = GOODS[s.id], cx = x + (i % 2) * (cw + 4), cy = gy + Math.floor(i / 2) * (ch + 3);
    if (cy + ch > y + h - 56) return;
    const cost = goodPrice(pr, g), afford = canSpend(pr, cost);
    const pressed = A.pressed && A.pressed.x === cx && A.pressed.y === cy && !s.sold;
    panel(cx, cy, cw, ch, { fill: pressed ? UI.panelEdge : UI.panelHi, top: RARITY[RARITIES[g.r].id] });
    if (s.guaranteed) rect(cx + 1, cy + 2, cw - 2, 1, R.G[3]);
    drawSprite(A.ctx, ICON[g.icon] || ICON.bag, cx + 9, cy + 14);
    textBox((g.short || g.name).toUpperCase(), cx + 17, cy + 4, cw - 19, 15, WHITE, { lineH: 8, maxLines: 2 });
    const cur = cost.gems ? 'gem' : 'coin', val = cost.gems ?? cost.gold;
    drawSprite(A.ctx, ICON[cur], cx + 7, cy + ch - 3, { outline: false });
    text(fmt(val), cx + 13, cy + ch - 10, afford ? (cost.gems ? R.B[3] : R.G[3]) : R.R[3], { outline: false });
    // hold-to-buy fill
    if (pressed) {
      if (!ui.hold || ui.hold.i !== i) ui.hold = { i, t: A.t };
      const k = clamp((A.t - ui.hold.t) / HOLD, 0, 1);
      rect(cx + 1, cy + ch - 3, Math.round((cw - 2) * k), 2, R.G[3]);
      if (k >= 1 && !ui.hold.done) {
        ui.hold.done = true;
        const r = buyGood(G, i);
        if (r === 'ok') { A.sfx('kaching'); spark(cx + cw / 2, cy + ch / 2, [R.G[3], WHITE], 14, 60); say(['A WISE CHOICE!', 'PLEASURE DOING BUSINESS!', 'ENJOY!', 'NO REFUNDS!'][i % 4]); }
        else { A.sfx('deny'); say(r === 'belt' ? 'YOUR BELT IS FULL!' : r === 'cap' ? 'ONE EXCHANGE PER RESTOCK!' : 'NOT ENOUGH COIN!'); }
      }
    } else if (ui.hold?.i === i) ui.hold = null;
    if (s.sold) {
      alpha(0.65, () => rect(cx + 1, cy + 1, cw - 2, ch - 2, INK));
      const sx = cx + cw / 2, sy = cy + ch / 2 - 3;
      rect(sx - 24, sy - 1, 48, 9, R.R[1]); rect(sx - 23, sy, 46, 7, R.R[2]);
      text('SOLD OUT', sx, sy + 1, WHITE, { align: 'center', outline: false });
    } else region(cx, cy, cw, ch, { onDown: () => { ui.hold = { i, t: A.t }; }, button: true });
  });
  // info line for the held/last card
  const hi = ui.hold ? ms.stock[ui.hold.i] : null;
  const iy = y + h - 54;
  // your belt (consumables land here)
  const belt = M(pr).belt, bx0 = x + w / 2 - 26;
  icon('c_bomb', bx0 - 9, iy - 11, { outline: false });
  for (let i = 0; i < 3; i++) { rect(bx0 + i * 18, iy - 24, 15, 15, INK); rect(bx0 + i * 18 + 1, iy - 23, 13, 13, UI.panelHi); if (belt[i]) drawSprite(A.ctx, ICON[CONSUMABLES[belt[i]].icon], bx0 + i * 18 + 8, iy - 12, { outline: false }); }
  if (hi) { const g = GOODS[hi.id]; text(fitText((g.desc || CONSUMABLES[g.consumable]?.desc || 'HOLD TO BUY').toUpperCase(), w), x + w / 2, iy, R.S[3], { align: 'center', outline: false }); }
  else if (!(pr.track?.merchantBuys > 0)) text('HOLD TO BUY', x + w / 2, iy, R.S[2], { align: 'center', outline: false }); // first visit only
  // investments: apply at the next restock
  const inv = ms.invest, sc = investCost(pr, 'slots'), rc = investCost(pr, 'rarity'), bw = Math.floor((w - 4) / 2);
  const rname = ['RARE', 'EPIC', 'LEGENDARY'][inv.rarity] || 'MAX';
  button(x, iy + 10, bw, 16, sc ? `+SLOT ${fmt(sc.gold)}G` : 'SLOTS MAX', () => { if (invest(G, 'slots')) { A.sfx('kaching'); say('MORE STOCK NEXT TIME!'); } else A.sfx('deny'); }, { variant: 'gold', disabled: !sc || !canSpend(pr, sc) });
  button(x + bw + 4, iy + 10, bw, 16, rc ? `${rname} ${rc.gems}` : 'GUARANTEED', () => { if (invest(G, 'rarity')) { A.sfx('kaching'); say(`SOMETHING ${rname} NEXT TIME!`); } else A.sfx('deny'); }, { variant: 'blue', disabled: !rc || !canSpend(pr, rc), iconName: rc ? 'gem' : null });
  const pend = [inv.slots ? `+${inv.slots} SLOT${inv.slots > 1 ? 'S' : ''}` : '', inv.rarity ? `${['', 'RARE', 'EPIC', 'LEGENDARY'][inv.rarity]}+` : ''].filter(Boolean).join(', ');
  if (pend) text(`NEXT: ${pend}`, x + w / 2, iy + 29, R.G[3], { align: 'center', outline: false });
  if (inRun) button(x, y + h - 18, w, 16, 'LEAVE', () => { A.sfx('door'); leaveMerchant(G); }, { variant: 'dim' });
  else button(x, y + h - 18, w, 16, 'CLOSE', () => { A.modal = null; }, { variant: 'dim' });
}

registerPhaseView('merchant', () => {
  const { W, L } = A;
  alpha(0.82, () => rect(0, L.FIELD, W, L.PANEL - L.FIELD, INK));
  drawMerchant({ x: 6, y: L.FIELD + 4, w: W - 12, h: L.PANEL - L.FIELD - 8 }, true);
});
A.openMerchant = () => { A.modal = 'merchant'; A.sfx('door'); };
registerModal('merchant', {
  draw() {
    const { W, H, L } = A, k = ease.out(clamp((A.t - (A.modalT || 0)) / 0.2, 0, 1));
    alpha(0.8 * k, () => rect(0, 0, W, H, INK));
    region(0, 0, W, H, { onTap: () => {}, onDown: () => {} });
    const y = L.FIELD + 2 + Math.round((1 - k) * 20);
    panel(4, y, W - 8, L.TABS - y - 2, { fill: UI.panel, top: R.G[2] });
    text('MERCHANT', W / 2, y + 4, R.G[3], { align: 'center' });
    drawMerchant({ x: 8, y: y + 14, w: W - 16, h: L.TABS - y - 18 }, false);
  },
});
onFx('merchant', () => { A.sfx('kaching'); say('WELCOME, TRAVELER!'); });
onFx('restock', () => { say('FRESH STOCK!'); });
void floatText; void flash; void icon; void MERCH;

// Shop tab entry point (agent C's merchant card)
import { shopHooks } from '../../../ui/screens/shop.js';
shopHooks.merchant = {
  label: () => { const n = roomsToRestock(A.game.profile); return M(A.game.profile).merchant.stock.length ? `RESTOCK ${n}` : 'FRESH'; },
  open: () => A.openMerchant(),
  locked: () => (merchantUnlocked(A.game.profile) ? null : 'BEAT THE RAT KING'),
};
Object.defineProperty(shopHooks.merchant, 'label', { get: () => { const pr = A.game.profile, n = roomsToRestock(pr); return M(pr).merchant.stock.length ? `RESTOCK IN ${n} ROOMS` : 'FRESH GOODS WAITING'; } });
