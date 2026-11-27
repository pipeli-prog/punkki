// Forge tab (DESIGN §7 + §18): FORGE (item ops), MERGE, SCRAP (salvage / sacrifice), SETS (token crafting),
// and the WORKSHOP sub-tab. Logic: src/meta/forge.js + src/meta/workshop.js. Reveals: src/ui/meta/reveal.js.
import { registerScreen, registerModal } from './registry.js';
import { RARITIES, MODS, TIERS } from '../../data/items.js';
import { SETS, SET_SLOTS } from '../../data/sets.js';
import { SET_ICON } from '../../art/sprites.js';
import { itemPower, weaponD, armorHp } from '../../sim/loot.js';
import { FORGE, SACRIFICE, TAB_UNLOCK, FORGE_FIRST_SHARDS, bestD } from '../../meta/data.js';
import * as F from '../../meta/forge.js';
import { knownSets } from '../../meta/shop.js';
import { A, rect, text, icon, region, alpha, panel, button, fitText, textBox, clamp } from '../kit.js';
import { R, INK, WHITE, UI, fmt, screenBg, subTabs, chip, costLabel, costButton, rc, bar, scrollList, confirmTap, isArmed, textWidth } from '../meta/ui.js';
import { itemTile, itemIcon } from '../icons.js';
import { itemName, mainStat, modLine, TIER_COL, itemKind, modRow, modShort, modIcon, statRow } from '../meta/itemtext.js';
import { reveal } from '../meta/reveal.js';
import { sparks, floater, flashBox, drawMiniFx } from '../meta/minifx.js';
import { drawWorkshop, wsAnyReady } from '../meta/workshopview.js';
import { drawSprite } from '../../gfx/sprite.js';
import { ICON } from '../../art/sprites.js';

export const forge = { sub: 'forge', mode: 'forge', sel: null, picking: false, scroll: {}, scrap: 'salvage', salvR: 1, sac: new Set() };
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const workshopOpen = pr => (pr.stats.minis || 0) > 0 || (pr.stats.bosses || 0) > 0 || Object.keys(pr.workshop || {}).length > 0;

function drawForge(bg) {
  const { W, L } = A, G = A.game, pr = G.profile;
  screenBg(bg);
  pr.meta.tabsSeen.forge = 1;
  if (!pr.meta.forgeGift) {
    F.forgeGift(G, FORGE_FIRST_SHARDS);
    reveal('card', { title: 'THE FORGE IS LIT!', icon: 'hammer', big: `+${FORGE_FIRST_SHARDS}`, col: R.O[3], lines: [['SHARDS', '', `+${FORGE_FIRST_SHARDS}`]], confetti: true });
  }
  let y = L.FIELD + 2;
  const wsLock = workshopOpen(pr) ? null : 'WORKSHOP: BEAT THE FIRST MINI-BOSS';
  subTabs([['forge', 'FORGE'], ['workshop', 'WORKSHOP', !wsLock && wsReady(pr), wsLock]], forge.sub, y, id => { forge.sub = id; forge.picking = false; });
  y += 15;
  chip('gold', 3, y, 52); chip('shards', 57, y, 44); chip('gems', 103, y, 34); chip('sing', 139, y, 23);
  y += 14;
  if (forge.sub === 'workshop') { drawWorkshop(y); drawMiniFx(); return; }
  const groups = F.mergeGroups(pr).length;
  subTabs([['forge', 'ITEM'], ['merge', 'MERGE', groups > 0], ['scrap', 'SCRAP'], ['sets', 'SETS', knownSets(pr).some(s => (pr.tokens[s] || 0) >= FORGE.setCraft)]], forge.mode, y, id => { forge.mode = id; forge.picking = false; });
  y += 15;
  if (forge.mode === 'forge') (forge.picking ? drawPicker : drawItemOps)(y);
  else if (forge.mode === 'merge') drawMerge(y);
  else if (forge.mode === 'scrap') drawScrap(y);
  else drawSets(y);
  drawMiniFx();
}
const wsReady = pr => wsAnyReady(pr);

// ---------- FORGE: one item, all operations ----------
function current() {
  const G = A.game, pr = G.profile;
  let it = forge.sel != null && G.item(forge.sel);
  if (!it || !F.forgeable(it)) { it = G.item(pr.equip.weapon) || pr.items.find(F.forgeable); forge.sel = it?.id ?? null; }
  return it;
}

function drawItemOps(y) {
  const { W, L } = A, G = A.game, pr = G.profile;
  const it = current();
  if (!it) { text('NO GEAR', W / 2, y + 30, R.S[3], { align: 'center', outline: false }); return; }
  // header: the item (tap to change)
  panel(3, y, W - 6, 30, { fill: UI.panelHi, top: rc(it.r) });
  const shake = A.t - (forge.hitT || -9) < 0.15 ? Math.round(Math.sin(A.t * 80) * 1) : 0;
  itemTile(A.ctx, it, 6 + shake, y + 4, 22, { equipped: G.isEquipped(it.id) });
  forge.tilePos = [17, y + 15];
  text(fitText(itemName(it).toUpperCase(), W - 54), 32, y + 4, rc(it.r), { outline: false });
  text(fitText(`LV ${it.L}${it.emp ? '  EMP ' + ROMAN[it.emp] : ''}`, W - 54), 32, y + 12, R.S[3], { outline: false });
  statRow(it, 32, y + 20, W - 58);
  button(W - 22, y + 8, 16, 14, '', () => { forge.picking = true; }, { variant: 'dim' });
  icon('bag', W - 14, y + 19, { outline: false });
  region(3, y, W - 26, 30, { onTap: () => { forge.picking = true; A.sfx('ui'); }, button: true });
  y += 33;
  const BW = 64;
  const row = (title, extra, l2, col, right, l2col = R.S[3]) => {
    panel(3, y, W - 6, 26, { fill: UI.panel });
    text(title, 7, y + 4, col, { outline: false });
    if (extra) text(fitText(extra, W - BW - 20 - textWidth(title)), 11 + textWidth(title), y + 4, col === WHITE ? R.M[3] : col, { outline: false });
    text(fitText(l2, W - BW - 16), 7, y + 15, l2col, { outline: false });
    right(W - 5 - BW, y + 3);
    y += 28;
  };
  // upgrade (+1 with the price, ×N for everything you can afford)
  {
    const c = F.upgradeCost(pr, it), n = F.upgradeAffordable(pr, it);
    row('UPGRADE', c ? '+11.5%' : '', c ? `LV ${it.L} > ${it.L + 1}` : `MAX LV ${F.upgradeCap(pr)}`, WHITE, (x, yy) => {
      if (!c) { text('MAX', x + BW / 2, yy + 7, R.G[3], { align: 'center', outline: false }); return; }
      costButton(x, yy, n > 1 ? BW - 22 : BW, 20, c, () => doUpgrade(it, 1), { label: '+1' });
      if (n > 1) button(x + BW - 20, yy, 20, 20, `X${n}`, () => doUpgrade(it, n), { variant: 'green' });
    });
  }
  // empower
  {
    const c = F.empowerCost(it), k = it.emp || 0;
    row('EMPOWER', c ? '+10%' : '', c ? `${ROMAN[k] || '0'} > ${ROMAN[k + 1]}` : 'X +100%', R.O[3], (x, yy) => {
      if (!c) { text('MAX', x + BW / 2, yy + 7, R.G[3], { align: 'center', outline: false }); return; }
      costButton(x, yy, BW, 20, c, () => {
        const r = F.empower(A.game, it.id);
        if (!r) return A.sfx('deny');
        A.sfx('forge');
        const prev = { ...it, emp: it.emp - 1 };
        reveal('card', { title: `EMPOWERED ${ROMAN[it.emp]}!`, item: it, col: R.O[3], confetti: it.emp >= 10, lines: [['STATS', `+${(it.emp - 1) * 10}%`, `+${it.emp * 10}%`], [it.slot === 'weapon' ? 'DAMAGE' : 'HP', it.slot === 'weapon' ? weaponD(prev) : armorHp(prev), it.slot === 'weapon' ? weaponD(it) : armorHp(it)]] });
      }, { label: 'EMPOWER', variant: 'gold' });
    });
  }
  // ascend
  {
    const c = F.ascendCost(pr, it), fod = c ? F.ascendFodder(pr, it).sort((a, b) => itemPower(a) - itemPower(b)) : [];
    const need = `${RARITIES[it.r]?.name.toUpperCase()} ${it.slot === 'weapon' ? 'WEAPON' : it.slot.toUpperCase()}`;
    const capT = F.capped(pr, it) ? FORGE.capText(pr.best?.biome || 1) : '';
    row('ASCEND', '', c ? '> ' + RARITIES[it.r + 1].name.toUpperCase() : '', rc(Math.min(6, it.r + 1)), (x, yy) => {
      if (!c && capT) { text('LOCKED', x + BW / 2, yy + 7, R.S[3], { align: 'center', outline: false }); region(x, yy, BW, 20, { onTap: () => { A.sfx('deny'); A.toast({ icon: 'lock', text: capT, pri: 2 }); } }); return; }
      if (!c) { text('MAX', x + BW / 2, yy + 7, R.G[3], { align: 'center', outline: false }); return; }
      const key = 'asc' + it.id, armed = isArmed(key);
      if (!fod.length) region(x, yy, BW, 20, { onTap: () => { A.sfx('deny'); A.toast({ icon: 'arrow', text: `NEEDS A SPARE ${need}`, pri: 2 }); } });
      costButton(x, yy, BW, 20, c, () => {
        if (!confirmTap(key)) { A.toast({ item: fod[0], text: 'TAP AGAIN: EATS ' + itemName(fod[0]).toUpperCase(), pri: 2, color: fod[0].r }); return; }
        const r = F.ascend(A.game, it.id, fod[0].id);
        if (!r) return A.sfx('deny');
        A.sfx('level');
        reveal('card', { title: 'ASCENDED!', item: it, col: rc(it.r), confetti: it.r >= 4, lines: [['RARITY', RARITIES[r.r0].name.toUpperCase(), RARITIES[r.r1].name.toUpperCase()], ['POWER', r.P0, r.P1], ['MOD SLOTS', F.maxMods({ ...it, r: r.r0 }), F.maxMods(it)]] });
      }, { label: armed ? 'SURE?' : fod.length ? `ASCEND (${fod.length})` : 'NO FODDER', variant: armed ? 'red' : 'blue', disabled: !fod.length });
    }, c ? rc(it.r + 1) : R.S[3]);
  }
  // socket
  {
    const c = F.socketCost(it), max = F.maxMods(it);
    row('SOCKET', '', `${it.mods.length}/${max}`, R.B[3], (x, yy) => {
      if (!c) { text('FULL', x + BW / 2, yy + 7, R.S[3], { align: 'center', outline: false }); return; }
      costButton(x, yy, BW, 20, c, () => {
        const r = F.socket(A.game, it.id);
        if (!r) return A.sfx('deny');
        A.sfx('whooshin');
        reveal('mod', { title: 'SOCKETING...', strip: r.strip, mod: r.mod, item: it });
      }, { label: 'SOCKET', variant: 'blue' });
    });
  }
  // mods + reforge (pick 1 of 3)
  // mods: icon + value, tap the price to reforge (pick 1 of 3)
  text('REFORGE', 6, y + 1, R.S[3], { outline: false });
  y += 10;
  it.mods.forEach((m, i) => {
    if (y > L.TABS - 15) return;
    const c = F.reforgeCost(it, i), pending = pr.meta.reforge?.id === it.id;
    panel(3, y, W - 6, 14, { fill: UI.panel, top: null });
    rect(3, y + 1, 2, 12, TIER_COL[m.t]);
    modRow(m, 7, y + 4, W - 50, { v: MODS[m.id].v[m.t] });
    costButton(W - 34, y + 2, 30, 10, pending ? {} : c, () => {
      const off = F.reforgeOffer(A.game, it.id, i);
      if (!off) return A.sfx('deny');
      A.sfx('whooshin'); A.modal = 'reforge';
    }, { variant: 'blue' });
    y += 16;
  });
  if (pr.meta.reforge && A.modal !== 'reforge' && A.modal !== 'reveal') A.modal = 'reforge'; // pending offer: always finish it
}

function doUpgrade(it, n) {
  const r = F.upgrade(A.game, it.id, n);
  if (!r) return A.sfx('deny');
  A.sfx('anvil');
  forge.hitT = A.t;
  const [x, y] = forge.tilePos || [17, 80];
  sparks(x, y, [R.O[3], R.G[3], WHITE], 10 + n * 2, 70, 40);
  flashBox(x - 11, y - 11, 22, 22, WHITE);
  floater(x + 14, y - 8, `+${r.L1 - r.L0} LV`, R.M[3]);
}

// item picker for the FORGE mode
function drawPicker(y) {
  const { W, L } = A, G = A.game, pr = G.profile;
  text('PICK AN ITEM', 4, y, WHITE, { outline: false });
  button(W - 40, y - 2, 36, 12, 'BACK', () => { forge.picking = false; }, { variant: 'dim' });
  y += 12;
  const items = pr.items.filter(F.forgeable).sort((a, b) => !!G.isEquipped(b.id) - !!G.isEquipped(a.id) || b.r - a.r || itemPower(b) - itemPower(a));
  grid(items, y, L.TABS - 2, 'pick', it => ({ sel: forge.sel === it.id, equipped: G.isEquipped(it.id) }), it => { forge.sel = it.id; forge.picking = false; A.sfx('ui'); });
}

// generic scrollable tile grid
function grid(items, top, bottom, key, opts, onPick) {
  const { W } = A, cols = 7, cell = 22, gx = Math.floor((W - cols * cell) / 2);
  const rows = Math.ceil(items.length / cols), st = (forge.scroll[key] ||= { scroll: 0 });
  scrollList(st, rows, 0, top, W, bottom, cell, (r, y) => {
    for (let c = 0; c < cols; c++) { const it = items[r * cols + c]; if (it) itemTile(A.ctx, it, gx + c * cell, y, cell - 1, opts(it)); }
  }, (r, x) => { const c = Math.floor((x - gx) / cell); const it = c >= 0 && c < cols ? items[r * cols + c] : null; if (it) onPick(it); });
  if (!items.length) text('NOTHING HERE YET', W / 2, top + 14, R.S[2], { align: 'center', outline: false });
}

// ---------- MERGE ----------
function drawMerge(y) {
  const { W, L } = A, G = A.game, pr = G.profile;
  const groups = F.mergeGroups(pr);
  button(4, y, W - 8, 14, groups.length ? `MERGE ALL (${groups.length})` : 'NOTHING TO MERGE', () => {
    const out = F.mergeAll(A.game);
    if (!out.length) return A.sfx('deny');
    const best = out.map(r => A.game.item(r.id)).filter(Boolean).sort((a, b) => b.r - a.r)[0];
    A.sfx('epic');
    reveal('card', { title: `${out.length} MERGES!`, item: best, col: rc(best.r), confetti: true, lines: [['BEST', RARITIES[best.r - 1].name.toUpperCase(), RARITIES[best.r].name.toUpperCase()], ['MERGES', '', String(out.length)]] });
  }, { variant: 'gold', disabled: !groups.length });
  y += 18;
  const st = (forge.scroll.merge ||= { scroll: 0 });
  scrollList(st, groups.length, 0, y, W, L.TABS - 2, 28, (i, yy) => {
    const g = groups[i], a = g[0];
    panel(3, yy, W - 6, 26, { fill: UI.panel, top: rc(a.r) });
    for (let k = 0; k < 3; k++) itemTile(A.ctx, g[k], 6 + k * 20, yy + 3, 19, { equipped: G.isEquipped(g[k].id) });
    text('>', 70, yy + 9, R.G[3], { outline: false });
    itemTile(A.ctx, { ...a, r: a.r + 1 }, 77, yy + 3, 19, {});
    text(fitText(RARITIES[a.r + 1].name.toUpperCase(), 40), 99, yy + 5, rc(a.r + 1), { outline: false });
    text(g.length > 3 ? `X${g.length}` : '', 99, yy + 14, R.S[3], { outline: false });
    button(W - 40, yy + 7, 34, 12, 'MERGE', () => {
      const r = F.merge(A.game, g.slice(0, 3).map(x => x.id));
      if (!r) return A.sfx('deny');
      const it = A.game.item(r.id);
      A.sfx('epic');
      reveal('card', { title: 'MERGED!', item: it, col: rc(it.r), confetti: it.r >= 4, lines: [['RARITY', RARITIES[r.r0].name.toUpperCase(), RARITIES[r.r1].name.toUpperCase()], ['MODS', '', String(it.mods.length)]] });
    }, { variant: 'gold' });
  });
  if (!groups.length) text('3 OF A KIND = 1 BETTER', W / 2, y + 12, R.S[2], { align: 'center', outline: false });
}

// ---------- SCRAP: salvage-all by rarity, sacrifice ----------
function drawScrap(y) {
  const { W, L } = A, G = A.game, pr = G.profile;
  subTabs([['salvage', 'SALVAGE'], ['sacrifice', 'SACRIFICE']], forge.scrap, y, id => { forge.scrap = id; forge.sac.clear(); }, { x0: 20 });
  y += 15;
  if (forge.scrap === 'salvage') {
    for (let r = 0; r <= 4; r++) {
      const x = 4 + r * 31, on = forge.salvR === r;
      rect(x, y, 29, 12, INK); rect(x + 1, y + 1, 27, 10, on ? UI.panelHi : UI.panel); rect(x + 1, y + 1, 27, 2, rc(r));
      text(RARITIES[r].name.slice(0, 4).toUpperCase(), x + 15, y + 4, on ? WHITE : R.S[3], { align: 'center', outline: false });
      region(x, y, 29, 12, { onTap: () => { forge.salvR = r; A.sfx('ui'); }, button: true });
    }
    y += 15;
    const list = pr.items.filter(it => it.r <= forge.salvR && !it.set && it.slot !== 'skill' && !G.isEquipped(it.id) && !it.lock);
    const val = list.reduce((s, it) => s + F.salvageValue(it), 0);
    const key = 'salv' + forge.salvR, armed = isArmed(key);
    button(4, y, W - 8, 14, armed ? `SURE? ${list.length}` : `SALVAGE ${list.length}  +${fmt(val)}`, () => {
      if (!list.length) return A.sfx('deny');
      if (!confirmTap(key)) return;
      const r = F.salvageAll(A.game, forge.salvR);
      A.sfx('salvage');
      sparks(W / 2, y + 7, [R.V[3], R.V[2], WHITE], 30, 90, 40);
      floater(W / 2, y - 2, `+${fmt(r.shards)} SHARDS`, R.V[3]);
    }, { variant: armed ? 'red' : 'blue', disabled: !list.length });
    y += 17;
    const ids = new Set(list.map(i => i.id));
    grid([...pr.items].sort((a, b) => a.r - b.r), y, L.TABS - 2, 'salv', it => ({ fill: ids.has(it.id) ? '#3a1820' : null, equipped: G.isEquipped(it.id) }), it => { A.toast({ item: it, text: `${itemName(it).toUpperCase()}: +${F.salvageValue(it)} SHARDS`, pri: 1, color: it.r }); });
    return;
  }
  // sacrifice
  const cap = F.sacCap(pr), tier = F.sacTier(pr);
  const sel = [...forge.sac].map(id => G.item(id)).filter(Boolean);
  const gD = F.sacGain(pr, sel.filter(i => F.sacPool(i) === 'dmg')), gH = F.sacGain(pr, sel.filter(i => F.sacPool(i) === 'hp'));
  const pool = (label, v, g, col, yy) => {
    text(label, 4, yy, col, { outline: false });
    bar(52, yy - 1, W - 100, 8, v / cap, col);
    if (g > 0) alpha(0.5 + 0.3 * Math.sin(A.t * 8), () => rect(53 + Math.round((W - 102) * v / cap), yy, Math.max(1, Math.round((W - 102) * Math.min(g, cap - v) / cap)), 6, WHITE));
    text(`+${(v * 100).toFixed(1)}%`, W - 4, yy, WHITE, { align: 'right', outline: false });
  };
  pool('DMG', pr.sacrifice.dmg, gD, R.O[3], y);
  pool('HP', pr.sacrifice.hp, gH, R.R[3], y + 10);
  y += 20;
  text(fitText(`CAP ${Math.round(cap * 100)}%  TIER ${ROMAN[tier] || '0'}`, W - 8), 4, y, R.S[3], { outline: false });
  y += 10;
  const cost = { gold: SACRIFICE.gold(bestD(pr)) };
  const key = 'sac', armed = isArmed(key);
  const bw = Math.floor((W - 12) / 2);
  button(4, y, bw, 22, 'AUTO-PICK', () => {
    forge.sac.clear();
    pr.items.filter(i => F.sacPool(i) && !G.isEquipped(i.id) && !i.set).sort((a, b) => itemPower(a) - itemPower(b)).slice(0, SACRIFICE.max).forEach(i => forge.sac.add(i.id));
  }, { variant: 'dim' });
  costButton(8 + bw, y, bw, 22, cost, () => {
    if (!sel.length) return A.sfx('deny');
    if (!confirmTap(key)) return;
    const r = F.sacrifice(A.game, [...forge.sac]);
    forge.sac.clear();
    if (!r) return A.sfx('deny');
    A.sfx('sacrifice');
    reveal('card', { title: 'SACRIFICE ACCEPTED', icon: 'skull', col: R.R[3], pct: true, lines: [['BASE DMG', r.dmg0, r.dmg1], ['BASE HP', r.hp0, r.hp1]] });
  }, { label: armed ? 'SURE?' : `OFFER ${sel.length}`, variant: armed ? 'red' : 'gold', disabled: !sel.length });
  y += 25;
  const cands = pr.items.filter(i => F.sacPool(i)).sort((a, b) => a.r - b.r || itemPower(a) - itemPower(b));
  grid(cands, y, L.TABS - 2, 'sac', it => ({ equipped: G.isEquipped(it.id), fill: forge.sac.has(it.id) ? (Math.floor(A.t * 4) % 2 ? '#6a2414' : '#4a2010') : null }), it => {
    if (G.isEquipped(it.id)) { A.sfx('deny'); A.toast({ icon: 'lock', text: 'UNEQUIP IT FIRST', pri: 1 }); return; }
    if (forge.sac.has(it.id)) forge.sac.delete(it.id);
    else if (forge.sac.size < SACRIFICE.max) forge.sac.add(it.id);
    else return A.sfx('deny');
    A.sfx('ui');
  });
}

// ---------- SETS: 3 tokens → the piece you choose ----------
function drawSets(y) {
  const { W, L } = A, G = A.game, pr = G.profile;
  const sets = [...new Set([...knownSets(pr), ...Object.keys(pr.tokens || {}).filter(s => SETS[s] && pr.tokens[s] > 0)])];
  const st = (forge.scroll.sets ||= { scroll: 0 });
  scrollList(st, sets.length, 0, y, W, L.TABS - 2, 46, (i, yy) => {
    const id = sets[i], set = SETS[id], tok = pr.tokens[id] || 0;
    const owned = new Set(pr.items.filter(x => x.set === id).map(x => x.slot));
    panel(3, yy, W - 6, 44, { fill: UI.panel, top: R[set.ramp || 'V'][2] });
    text(fitText(set.name.toUpperCase(), W - 60), 7, yy + 4, R[set.ramp || 'V'][3], { outline: false });
    icon('token', W - 34, yy + 11, { outline: false });
    text(`${tok}/${FORGE.setCraft}`, W - 8, yy + 4, tok >= FORGE.setCraft ? R.G[3] : WHITE, { align: 'right', outline: false });
    SET_SLOTS.forEach((slot, k) => {
      const x = 6 + k * 39, has = owned.has(slot), ic = SET_ICON[id]?.[slot] || slot;
      rect(x, yy + 14, 37, 27, INK); rect(x + 1, yy + 15, 35, 25, has ? UI.panelHi : UI.panel);
      alpha(has ? 1 : 0.35, () => drawSprite(A.ctx, ICON[ic] || ICON[slot], x + 18, yy + 27, { outline: has }));
      const can = tok >= FORGE.setCraft;
      button(x + 2, yy + 28, 33, 11, has ? 'RENEW' : 'CRAFT', () => {
        const r = F.craftSet(A.game, id, slot);
        if (!r) { A.sfx('deny'); A.toast({ icon: 'token', text: `NEED ${FORGE.setCraft} ${set.short.toUpperCase()} TOKENS`, pri: 1 }); return; }
        const it = A.game.item(r.id);
        A.sfx('epic');
        reveal('card', { title: 'SET PIECE CRAFTED!', item: it, col: R.V[3], confetti: true, lines: [['PIECE', '', set.pieces[slot].desc.toUpperCase()]] });
      }, { variant: can ? (has ? 'blue' : 'gold') : 'dim', disabled: !can });
    });
  });
  if (!sets.length) text('NO SETS YET', W / 2, y + 14, R.S[2], { align: 'center', outline: false });
}

// ---------- reforge: pick 1 of 3 (or keep the old one) ----------
function drawReforge() {
  const { W, L } = A, G = A.game, pr = G.profile, rf = pr.meta.reforge;
  if (!rf) { A.modal = null; return; }
  const it = G.item(rf.id);
  if (!it) { pr.meta.reforge = null; A.modal = null; return; }
  const k = Math.min(1, (A.t - (A.modalT || 0)) / 0.2);
  alpha(0.85 * k, () => rect(0, 0, W, A.H, INK));
  region(0, 0, W, A.H, { onTap: () => {} });
  const y0 = L.FIELD + 16;
  text('REFORGE', W / 2, y0, R.B[3], { align: 'center' });
  text(fitText(itemName(it).toUpperCase(), W - 10), W / 2, y0 + 11, rc(it.r), { align: 'center', outline: false });
  const card = (m, i, yy, label) => {
    const dly = i * 0.12, kk = clamp((A.t - (A.modalT || 0) - dly) / 0.25, 0, 1);
    if (kk <= 0) return;
    const x = Math.round(6 + (1 - kk) * (i % 2 ? 40 : -40));
    alpha(kk, () => {
      panel(x, yy, W - 12, 24, { fill: UI.panelHi, top: TIER_COL[m.t] });
      drawSprite(A.ctx, ICON[modIcon(m.id)] || ICON.star, x + 11, yy + 17, {});
      text(fitText(modShort(m, MODS[m.id].v[m.t]), W - 50), x + 22, yy + 9, TIER_COL[m.t], { outline: false });
      text(label || TIERS[m.t], x + W - 16, yy + 9, R.S[3], { align: 'right', outline: false });
    });
    region(6, yy, W - 12, 24, { onTap: () => { const r = F.reforgePick(A.game, i); A.modal = null; if (r && i >= 0) { A.sfx('epic'); reveal('mod', { title: 'REFORGED!', strip: F.stripFor(A.game, it, r.mod), mod: r.mod, item: it }); RVskip(); } else A.sfx('ui'); }, button: true });
  };
  rf.opts.forEach((m, i) => card(m, i, y0 + 24 + i * 28));
  card(rf.old, -1, y0 + 24 + rf.opts.length * 28 + 8, 'KEEP');
}
import { RV } from '../meta/reveal.js';
const RVskip = () => { RV.phase = 'card'; RV.cardT = A.t; };

registerModal('reforge', { draw: drawReforge });
registerScreen('forge', {
  label: 'FORGE', icon: 'hammer', order: 30, draw: drawForge,
  lock: () => (A.game.profile.level < TAB_UNLOCK.forge.level ? TAB_UNLOCK.forge.text : null),
  badge: () => F.mergeGroups(A.game.profile).length > 0,
});
