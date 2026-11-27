// Gear tab: equipped slots (incl. off-hand + 2nd charm), stats, set panel, bag with filters (All/Weapons/Skills/
// Armor/Merge), sort, ⬆ better-than-equipped, Equip best / Unequip all, item card with hand picker, skills (all 18,
// tiers from skill items), options (auto-salvage, enemy size) and the Journal (trophies, bestiary, book, stats).
import { RAMPS, INK, WHITE, UI, RARITY } from '../gfx/palette.js';
import { drawSprite } from '../gfx/sprite.js';
import { ICON, SET_ICON } from '../art/sprites.js';
import { fmt, PLAYER } from '../data/balance.js';
import { RARITIES, WEAPONS, CHARMS, MODS, TIERS, pct } from '../data/items.js';
import { SETS, SET_SLOTS } from '../data/sets.js';
import { SKILLS, SKILL_TIER_CD } from '../data/skills.js';
import { A, rect, text, textWidth, icon, region, alpha, panel, button, wrap, clamp, fitText, textBox } from './kit.js';
import { itemTile, itemIcon } from './icons.js';
import { itemName, itemPower, weaponD, armorHp, salvageValue } from '../sim/loot.js';
import { modRow, statRow } from './meta/itemtext.js';
import { mergeableIds } from '../meta/forge.js';
import { wt } from '../meta/workshop.js';
import { skillTier, skillOwned } from '../meta/effects.js';
import { claimableCount } from '../meta/achievements.js';
import { saveSettings } from '../save.js';
import { registerModal } from './screens/registry.js';
import { scrollList, subTabs } from './meta/ui.js';
import { openJournal } from './screens/journal.js';

const R = RAMPS;
const G_ = () => A.game;
export const gear = { sub: 'items', sel: null, scroll: 0, skillSlot: 0, armed: null, armedT: 0, filter: 'all', sort: 'rarity', skScroll: { scroll: 0 }, invScroll: { scroll: 0 } };
const SLOT_ORDER = ['weapon', 'offhand', 'helm', 'chest', 'charm', 'charm2', 'gloves', 'boots'];
const SLOT_ICON = { weapon: 'sword', offhand: 'offhand', helm: 'helm', chest: 'chest', gloves: 'gloves', boots: 'boots', charm: 'charm', charm2: 'charm' };
const rc = r => RARITY[RARITIES[r].id];
const slotOpen = (pr, s) => s === 'offhand' ? wt(pr, 'dualwield') > 0 : s === 'charm2' ? wt(pr, 'charm2') > 0 : true;
const SIZES = [1, 2], SIZE_NAMES = ['NORMAL', 'BIG']; // integer scales only (crisp pixels)

export function drawGear(bg) {
  const { W, L, ctx } = A;
  ctx.drawImage(bg, 0, 0);
  alpha(0.82, () => rect(0, 0, W, L.TABS, INK));
  const G = G_(), pr = G.profile;
  const y0 = L.FIELD + 2;
  subTabs([['items', 'ITEMS'], ['skills', 'SKILLS']], gear.sub, y0, id => { gear.sub = id; gear.sel = null; }, { w: 42 });
  // journal + options buttons (right)
  const n = claimableCount(pr);
  iconBtn(W - 50, y0, 'trophy', () => openJournal('trophy'), n > 0);
  iconBtn(W - 34, y0, 'book', () => openJournal('beasts'));
  iconBtn(W - 18, y0, 'cog', () => { A.modal = 'gearopts'; A.sfx('ui'); });
  if (gear.sub === 'items') drawItems(y0 + 15); else drawSkills(y0 + 15);
  if (gear.sel != null) drawCard();
}
export const gearBadge = () => claimableCount(A.game.profile) > 0;

function iconBtn(x, y, ic, onTap, badge = false) {
  const pressed = A.pressed && A.pressed.x === x && A.pressed.y === y;
  rect(x, y, 14, 12, INK); rect(x + 1, y + 1, 12, 10, pressed ? UI.panelEdge : UI.panel);
  icon(ic, x + 7, y + 11 + (pressed ? 1 : 0), { outline: false });
  if (badge) { rect(x + 10, y - 2, 5, 5, INK); rect(x + 11, y - 1, 3, 3, Math.floor(A.t * 3) % 2 ? R.R[3] : R.G[3]); }
  region(x, y, 14, 12, { onTap: () => { A.sfx('ui'); onTap(); }, button: true });
}

function slotBox(x, y, s, it, slot, open) {
  if (it) { itemTile(A.ctx, it, x, y, s, {}); return; } // the same tile as everywhere (rarity bar on top)
  rect(x, y, s, s, INK);
  rect(x + 1, y + 1, s - 2, s - 2, UI.panel);
  if (!open) {
    alpha(0.5, () => drawSprite(A.ctx, ICON.lock, x + s / 2, y + s / 2 + 4, { outline: false }));
  } else alpha(0.25, () => drawSprite(A.ctx, ICON[SLOT_ICON[slot]] || ICON.shield, x + s / 2, y + s / 2 + 5, { outline: false }));
}

function drawItems(y) {
  const { W, L } = A;
  const G = G_(), pr = G.profile, st = G.st;
  const eq = {};
  for (const s of SLOT_ORDER) eq[s] = pr.equip[s] ? G.item(pr.equip[s]) : null;
  // equipped: 4 × 2
  const s = 19;
  SLOT_ORDER.forEach((slot, i) => {
    const x = 3 + (i % 4) * 20, yy = y + Math.floor(i / 4) * 20, open = slotOpen(pr, slot);
    slotBox(x, yy, s, eq[slot], slot, open);
    region(x, yy, s, s, { onTap: () => {
      if (!open) { A.sfx('deny'); A.toast({ icon: 'lock', text: slot === 'offhand' ? 'WORKSHOP: DUAL WIELD' : 'WORKSHOP: SECOND CHARM', pri: 1 }); return; }
      if (eq[slot]) { gear.sel = eq[slot].id; A.sfx('ui'); }
      else { gear.filter = slot === 'offhand' || slot === 'weapon' ? 'weapons' : slot.startsWith('charm') ? 'all' : 'armor'; A.sfx('ui'); }
    }, button: true });
  });
  // stats
  const sx = 86;
  // stats: icon + value (damage, swing time, HP, crit, armor)
  const lines = [
    ['sword', fmt(st.D), R.G[3]],
    ['clock', st.cd.toFixed(2) + 'S', WHITE],
    ['heart', fmt(st.maxHp), R.R[3]],
    ['critical', pct(st.critChance), R.G[3]],
    ['shield', pct(st.drTotal), WHITE],
  ];
  lines.forEach(([ic, v, c], i) => {
    icon(ic, sx + 4, y + i * 8 + 7, { outline: false });
    text(fitText(v, W - sx - 16), W - 4, y + i * 8, c, { align: 'right', outline: false });
  });
  region(sx, y, W - sx, 40, { onTap: () => openJournal('stats'), button: true });
  // set panel: the set you wear most (or own most)
  let yy = y + 42;
  drawSetPanel(yy, eq);
  yy += 32;
  // buttons
  const bw = 46;
  button(4, yy, 60, 13, 'EQUIP BEST', () => { const n = G.equipBest(); A.sfx(n ? 'drop' : 'deny'); if (!n) A.toast({ icon: 'shield', text: 'ALREADY BEST', pri: 1 }); }, { variant: 'gold' });
  button(66, yy, 44, 13, 'UNEQUIP', () => {
    let n = 0;
    for (const sl of Object.keys(pr.equip)) if (sl !== 'weapon' && pr.equip[sl]) { pr.equip[sl] = null; n++; }
    G.recalc(); G.emit('save', {}); A.sfx(n ? 'ui' : 'deny');
  }, { variant: 'dim' });
  const armed = gear.armed === 'salvage' && A.t - gear.armedT < 2.5;
  const junk = pr.items.filter(i => i.r <= 1 && !i.set && i.slot !== 'skill' && !G.isEquipped(i.id)).length;
  button(112, yy, W - 116, 13, armed ? `SURE? ${junk}` : 'SALVAGE', () => {
    if (!junk) { A.sfx('deny'); A.toast({ icon: 'shard', text: 'NO COMMON/UNCOMMON JUNK', pri: 1 }); return; }
    if (!armed) { gear.armed = 'salvage'; gear.armedT = A.t; A.sfx('ui'); return; }
    const before = pr.shards; G.salvageBelow(1); gear.armed = null;
    A.toast({ icon: 'shard', text: `+${fmt(pr.shards - before)} SHARDS`, pri: 1 });
  }, { variant: armed ? 'red' : 'blue', disabled: !junk && !armed });
  yy += 16;
  // filters + sort
  const mergeIds = mergeableIds(pr);
  const filters = [['all', 'bag', 'ALL'], ['weapons', 'sword', 'WEAPONS'], ['armor', 'helm', 'ARMOR'], ['skills', 'book', 'SKILLS']];
  if (mergeIds.size) filters.push(['merge', 'shard', 'MERGEABLE']);
  else if (gear.filter === 'merge') gear.filter = 'all';
  const fw = 24;
  filters.forEach(([id, ic, tip], i) => {
    const x = 3 + i * (fw + 2), on = gear.filter === id, glow = id === 'merge' && Math.floor(A.t * 3) % 2;
    rect(x, yy, fw, 12, INK); rect(x + 1, yy + 1, fw - 2, 10, on ? UI.panelHi : glow ? '#4a3a18' : UI.panel);
    if (on) rect(x + 1, yy + 1, fw - 2, 1, id === 'merge' ? R.G[3] : R.B[3]);
    alpha(on || id === 'merge' ? 1 : 0.6, () => icon(ic, x + fw / 2, yy + 11, { outline: false }));
    region(x, yy, fw, 12, { onTap: () => { gear.filter = id; gear.invScroll.scroll = 0; A.sfx('ui'); A.toast({ icon: ic, text: tip, pri: 1 }); }, button: true });
  });
  const sorts = { rarity: 'RAR', level: 'LV', new: 'NEW', power: 'PWR' };
  const sw = 22, sxx = W - 3 - sw;
  rect(sxx, yy, sw, 11, INK); rect(sxx + 1, yy + 1, sw - 2, 9, UI.panel);
  text(sorts[gear.sort], sxx + sw / 2, yy + 2, R.G[3], { align: 'center', outline: false });
  region(sxx, yy, sw, 11, { onTap: () => { const k = Object.keys(sorts); gear.sort = k[(k.indexOf(gear.sort) + 1) % k.length]; A.sfx('ui'); }, button: true });
  yy += 13;
  // bag
  const items = sortedBag(mergeIds);
  icon('bag', 8, yy + 7, { outline: false }); text(String(items.length), 15, yy, R.S[3], { outline: false });
  icon('shard', W - 34, yy + 7, { outline: false });
  text(fmt(pr.shards), W - 4, yy, R.V[3], { align: 'right', outline: false });
  yy += 9;
  const cols = 7, cell = 22, gx = Math.floor((W - cols * cell) / 2), top = yy, bottom = L.TABS - 2;
  const best = bestPerSlot(G);
  const rows = Math.ceil(items.length / cols);
  scrollList(gear.invScroll, rows, 0, top, W, bottom, cell, (r, ry) => {
    for (let c = 0; c < cols; c++) {
      const it = items[r * cols + c];
      if (!it) continue;
      const x = gx + c * cell;
      const mg = gear.filter === 'merge';
      itemTile(A.ctx, it, x, ry, cell - 1, { sel: gear.sel === it.id, equipped: G.isEquipped(it.id), best: best.has(it.id), isNew: it.isNew, fill: mg && Math.floor(A.t * 3) % 2 ? '#3a2e18' : null });
    }
  }, (r, x) => {
    const c = Math.floor((x - gx) / cell), it = c >= 0 && c < cols ? items[r * cols + c] : null;
    if (it) { gear.sel = it.id; A.sfx('ui'); }
  });
  if (!items.length) text('EMPTY', W / 2, top + 20, R.S[2], { align: 'center', outline: false });
}

function drawSetPanel(yy, eq) {
  const { W } = A, G = G_(), pr = G.profile, st = G.st;
  const worn = Object.entries(st.sets || {}).sort((a, b) => b[1] - a[1])[0];
  let id = worn?.[0];
  if (!id) { const own = {}; for (const it of pr.items) if (it.set) own[it.set] = (own[it.set] || 0) + 1; id = Object.entries(own).sort((a, b) => b[1] - a[1])[0]?.[0] || Object.keys(SETS)[0]; }
  const set = SETS[id];
  if (!set) return;
  const n = st.sets?.[id] || 0, ramp = R[set.ramp || 'V'];
  const owned = new Set(pr.items.filter(i => i.set === id).map(i => i.slot));
  panel(3, yy, W - 6, 30, { fill: UI.panel, top: n >= 4 ? ramp[3] : n >= 2 ? ramp[2] : UI.panelEdge });
  text(fitText(set.name.toUpperCase(), W - 40), 7, yy + 3, n ? ramp[3] : R.S[3], { outline: false });
  text(`${n}/4`, W - 7, yy + 3, n >= 4 ? R.G[3] : WHITE, { align: 'right', outline: false });
  SET_SLOTS.forEach((slot, i) => {
    const on = eq[slot]?.set === id, ic = ICON[SET_ICON[id]?.[slot]] || ICON[slot];
    const x = 12 + i * 13;
    if (on) drawSprite(A.ctx, ic, x, yy + 26, { outline: true });
    else alpha(owned.has(slot) ? 0.55 : 0.15, () => drawSprite(A.ctx, ic, x, yy + 26, { outline: false }));
  });
  // the active bonus only (it is feedback); the full list is a tap away (toast) and in Forge > Sets
  const bonus = n >= 4 ? (set.full?.name || 'FULL SET') : n >= 2 ? set.two?.desc || '' : '';
  if (bonus) textBox(bonus.toUpperCase(), 64, yy + 12, W - 72, 16, R.G[3], { maxLines: 2 });
  region(3, yy, W - 6, 30, { onTap: () => { A.sfx('ui'); A.toast({ icon: SET_ICON[id]?.helm || 'crown', text: `2: ${(set.two?.desc || '').toUpperCase()}  4: ${(set.full?.name || 'FULL SET').toUpperCase()}`, pri: 1 }); }, button: true });
}

function sortedBag(mergeIds) {
  const G = G_(), pr = G.profile;
  const order = { weapon: 0, helm: 1, chest: 2, gloves: 3, boots: 4, charm: 5, skill: 6 };
  let list = pr.items;
  const f = gear.filter;
  if (f === 'weapons') list = list.filter(i => i.slot === 'weapon');
  else if (f === 'armor') list = list.filter(i => SET_SLOTS.includes(i.slot) || i.slot === 'charm');
  else if (f === 'skills') list = list.filter(i => i.slot === 'skill');
  else if (f === 'merge') list = list.filter(i => mergeIds.has(i.id));
  const by = {
    rarity: (a, b) => (order[a.slot] ?? 9) - (order[b.slot] ?? 9) || b.r - a.r || itemPower(b) - itemPower(a),
    level: (a, b) => b.L - a.L || b.r - a.r,
    new: (a, b) => (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0) || b.id - a.id,
    power: (a, b) => itemPower(b) * (1 + b.r * 0.1) - itemPower(a) * (1 + a.r * 0.1),
  }[gear.sort];
  const sorted = [...list].sort(by);
  if (f === 'merge') sorted.sort((a, b) => `${a.slot}${a.type}${a.r}`.localeCompare(`${b.slot}${b.type}${b.r}`));
  return sorted;
}

// items that beat what is equipped in their slot (⬆ badge)
function bestPerSlot(G) {
  const out = new Set(), pr = G.profile;
  for (const it of pr.items) {
    if (it.slot === 'skill') { if (skillTier(pr, it.type) === it.r && pr.items.filter(x => x.slot === 'skill' && x.type === it.type && x.r === it.r).length === 1 && !pr.skills.includes(it.type) && skillOwned(pr, it.type, SKILLS)) out.add(it.id); continue; }
    if (G.isEquipped(it.id)) continue;
    const cur = pr.equip[it.slot] ? G.item(pr.equip[it.slot]) : null;
    if (!cur || itemPower(it) > itemPower(cur) * 1.02) out.add(it.id);
  }
  return out;
}

// ---------- item card: name (rarity colour), main stat as icons, mods as icon + value ----------
function cardLines(it) {
  const out = [];
  if (it.slot === 'weapon') out.push({ s: WEAPONS[it.type].trait.toUpperCase(), c: R.S[3] });
  else if (it.slot === 'skill') out.push({ s: SKILLS[it.type].desc.toUpperCase(), c: R.G[3] });
  else if (it.set) out.push({ s: SETS[it.set].pieces[it.slot].desc.toUpperCase(), c: R.V[3] });
  if (it.emp) out.push({ s: `EMP ${['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][it.emp]} +${it.emp * 10}%`, c: R.O[3] });
  for (const m of it.mods || []) out.push({ mod: m });
  return out;
}
function drawCard() {
  const { W, L } = A;
  const G = G_(), pr = G.profile, it = G.item(gear.sel);
  if (!it) { gear.sel = null; return; }
  if (it.isNew) it.isNew = false;
  const eqSlot = Object.keys(pr.equip).find(s => pr.equip[s] === it.id);
  const cmpSlot = it.slot === 'skill' || it.slot === 'charm' ? null : it.slot;
  const cur = cmpSlot && pr.equip[cmpSlot] ? G.item(pr.equip[cmpSlot]) : null;
  const lines = cardLines(it).slice(0, 7);
  const x = 4, w = W - 8;
  const h = 49 + lines.length * 10;
  const y = L.TABS - h - 4;
  alpha(0.5, () => rect(0, L.FIELD, W, L.TABS - L.FIELD, INK));
  region(0, L.FIELD, W, L.TABS - L.FIELD, { onTap: () => { gear.sel = null; } });
  const col = rc(it.r);
  panel(x, y, w, h, { fill: UI.panel, top: col });
  region(x, y, w, h, { onTap: () => {} });
  rect(x + 5, y + 5, 22, 22, INK); rect(x + 6, y + 6, 20, 20, UI.panelHi);
  itemIcon(A.ctx, it, x + 16, y + 22);
  const lv = `LV${it.L}${eqSlot === 'offhand' ? ' OFF' : ''}`;
  text(fitText(itemName(it).toUpperCase(), w - 40 - textWidth(lv)), x + 32, y + 6, col, { outline: false });
  text(lv, x + w - 6, y + 6, R.S[3], { align: 'right', outline: false });
  statRow(it, x + 32, y + 17, w - 38);
  // vs equipped: one coloured number
  if (cur && !eqSlot) {
    const d = it.slot === 'weapon' ? weaponD(it) / WEAPONS[it.type].cd - weaponD(cur) / WEAPONS[cur.type].cd : armorHp(it) - armorHp(cur);
    const s = `${d >= 0 ? '+' : ''}${fmt(Math.round(d * 10) / 10 || 0)}${it.slot === 'weapon' ? ' DPS' : ' HP'}`;
    text(s, x + w - 6, y + 17, d >= 0 ? R.M[3] : R.R[3], { align: 'right', outline: false });
  }
  let yy = y + 32;
  for (const l of lines) {
    if (l.mod) modRow(l.mod, x + 5, yy, w - 11);
    else text(fitText(l.s, w - 12), x + 6, yy, l.c, { outline: false });
    yy += 10;
  }
  const by = y + h - 17, bw = Math.floor((w - 16) / 3);
  // 1: equip / unequip / use skill
  if (it.slot === 'skill') {
    button(x + 4, by, bw, 13, 'SKILLS', () => { gear.sub = 'skills'; gear.sel = null; A.sfx('ui'); }, { variant: 'gold' });
  } else if (eqSlot) button(x + 4, by, bw, 13, 'UNEQUIP', () => { if (eqSlot === 'weapon') { A.sfx('deny'); A.toast({ icon: 'sword', text: 'KEEP A WEAPON', pri: 1 }); return; } G.unequip(eqSlot); A.sfx('ui'); }, { variant: 'dim' });
  else button(x + 4, by, bw, 13, 'EQUIP', () => equipFlow(it), { variant: 'gold' });
  // 2: forge it
  const forgeable = it.slot === 'weapon' || SET_SLOTS.includes(it.slot);
  button(x + 8 + bw, by, bw, 13, 'FORGE', () => { gear.sel = null; A.setTab?.('forge'); import('./screens/forge.js').then(m => { m.forge.sub = 'forge'; m.forge.mode = 'forge'; m.forge.sel = it.id; m.forge.picking = false; }); }, { variant: 'blue', disabled: !forgeable || pr.level < 4 });
  // 3: salvage
  const armed = gear.armed === it.id && A.t - gear.armedT < 2.5;
  button(x + 12 + bw * 2, by, w - 16 - bw * 2, 13, armed ? 'SURE?' : `+${salvageValue(it)}`, () => {
    if (eqSlot) { A.sfx('deny'); return; }
    if ((it.r >= 2 || it.slot === 'skill') && !armed) { gear.armed = it.id; gear.armedT = A.t; A.sfx('ui'); return; }
    G.salvage(it.id); gear.sel = null; gear.armed = null;
  }, { variant: armed ? 'red' : 'blue', disabled: !!eqSlot, iconName: armed ? null : 'shard' });
}

// equip with the hand picker (weapons + Dual Wield) / charm picker (2nd charm slot)
function equipFlow(it) {
  const G = G_(), pr = G.profile;
  if (it.slot === 'weapon' && slotOpen(pr, 'offhand')) { gear.pick = it.id; A.modal = 'handpick'; A.sfx('ui'); return; }
  if (it.slot === 'charm' && slotOpen(pr, 'charm2')) { gear.pick = it.id; A.modal = 'handpick'; A.sfx('ui'); return; }
  doEquip(it, it.slot);
}
function doEquip(it, slot) {
  const G = G_(), pr = G.profile;
  // never the same item in two slots; the 2nd charm must be a different charm
  for (const s of Object.keys(pr.equip)) if (pr.equip[s] === it.id && s !== slot) pr.equip[s] = null;
  if (slot === 'charm2' || slot === 'charm') {
    const other = pr.equip[slot === 'charm' ? 'charm2' : 'charm'], o = other && G.item(other);
    if (o && o.type === it.type) { A.sfx('deny'); A.toast({ icon: 'charm', text: 'ALREADY WEARING THAT CHARM', pri: 2 }); return; }
  }
  if (slot === it.slot) G.equip(it.id);
  else { pr.equip[slot] = it.id; it.isNew = false; G.recalc(); G.emit('save', {}); }
  A.sfx('drop'); gear.sel = null;
}
function drawHandPick() {
  const { W, L } = A, G = G_(), it = G.item(gear.pick);
  if (!it) { A.modal = null; return; }
  alpha(0.7, () => rect(0, 0, W, A.H, INK));
  region(0, 0, W, A.H, { onTap: () => { A.modal = null; } });
  const weapon = it.slot === 'weapon';
  const x = 14, w = W - 28, h = 68, y = L.FIELD + 70;
  panel(x, y, w, h, { fill: UI.panel, top: rc(it.r) });
  text(fitText(itemName(it).toUpperCase(), w - 8), W / 2, y + 10, rc(it.r), { align: 'center', outline: false });
  const pr = G.profile, a = weapon ? 'weapon' : 'charm', b = weapon ? 'offhand' : 'charm2';
  const bw = Math.floor((w - 12) / 2);
  const cur = s => pr.equip[s] ? itemName(G.item(pr.equip[s]) || {}) : 'EMPTY';
  button(x + 4, y + 30, bw, 22, weapon ? 'MAIN' : 'CHARM 1', () => { A.modal = null; doEquip(it, a); }, { variant: 'gold' });
  button(x + 8 + bw, y + 30, bw, 22, weapon ? 'OFF 75%' : 'CHARM 2', () => { A.modal = null; doEquip(it, b); }, { variant: 'blue' });
  text(fitText(String(cur(a)).toUpperCase(), bw), x + 4 + bw / 2, y + 55, R.S[3], { align: 'center', outline: false });
  text(fitText(String(cur(b)).toUpperCase(), bw), x + 8 + bw * 1.5, y + 55, R.S[3], { align: 'center', outline: false });
}

// ---------- options: auto-salvage threshold, enemy size ----------
function drawOpts() {
  const { W, L } = A, pr = G_().profile;
  alpha(0.75, () => rect(0, 0, W, A.H, INK));
  region(0, 0, W, A.H, { onTap: () => { A.modal = null; } });
  const x = 8, w = W - 16, h = 98, y = L.FIELD + 50;
  panel(x, y, w, h, { fill: UI.panel, top: R.B[3] });
  region(x, y, w, h, { onTap: () => {} });
  text('OPTIONS', W / 2, y + 5, R.B[3], { align: 'center' });
  text('AUTO-SALVAGE', x + 6, y + 18, WHITE, { outline: false });
  const opts = [[-1, 'OFF'], [0, 'COM'], [1, 'UNC'], [2, 'RARE']];
  const ow = Math.floor((w - 12 - 9) / 4);
  opts.forEach(([v, l], i) => {
    const on = (pr.meta.autoSalv ?? -1) === v;
    button(x + 6 + i * (ow + 3), y + 28, ow, 13, l, () => { pr.meta.autoSalv = v; A.game.emit('save', {}); }, { variant: on ? (v < 0 ? 'green' : 'red') : 'dim' });
  });
  text('ENEMY SIZE', x + 6, y + 50, WHITE, { outline: false });
  const cur = A.settings.enemySize >= 1.5 ? 2 : 1, sw = Math.floor((w - 12 - 3) / 2);
  SIZES.forEach((v, i) => {
    button(x + 6 + i * (sw + 3), y + 60, sw, 13, SIZE_NAMES[i], () => { A.settings.enemySize = v; saveSettings(A.settings); }, { variant: cur === v ? 'green' : 'dim' });
  });
  button(x + 6, y + h - 18, w - 12, 14, 'DONE', () => { A.modal = null; }, { variant: 'gold' });
}

// ---------- skills: all 18; tier = best skill item rarity ----------
function drawSkills(y) {
  const { W, L } = A;
  const G = G_(), pr = G.profile;
  const slots = PLAYER.skillSlotLevels;
  const s = 24, gap = 6, x0 = Math.round((W - (4 * s + 3 * gap)) / 2);
  for (let i = 0; i < 4; i++) {
    const x = x0 + i * (s + gap), yy = y + 1;
    const unlocked = pr.level >= slots[i];
    const sel = gear.skillSlot === i;
    rect(x - 1, yy - 1, s + 2, s + 2, sel && unlocked ? R.G[3] : INK);
    rect(x, yy, s, s, INK); rect(x + 1, yy + 1, s - 2, s - 2, unlocked ? UI.panelHi : UI.panel);
    if (!unlocked) { icon('lock', x + s / 2, yy + 12, { outline: false }); text('LV' + slots[i], x + s / 2, yy + 15, R.S[2], { align: 'center', outline: false }); }
    else if (pr.skills[i]) { const T = skillTier(pr, pr.skills[i]); rect(x + 1, yy + 1, s - 2, 1, rc(T)); icon(pr.skills[i], x + s / 2, yy + s / 2 + 5); }
    else text('+', x + s / 2, yy + 9, R.S[3], { align: 'center', outline: false });
    if (unlocked) region(x, yy, s, s, { onTap: () => { gear.skillSlot = i; A.sfx('ui'); }, button: true });
  }
  const yy = y + 30;
  const ids = Object.keys(SKILLS).sort((a, b) => skillOwned(pr, b, SKILLS) - skillOwned(pr, a, SKILLS) || SKILLS[a].unlock - SKILLS[b].unlock);
  scrollList(gear.skScroll, ids.length, 0, yy, W, L.TABS - 2, 27, (i, ry) => {
    const id = ids[i], sk = SKILLS[id];
    const owned = skillOwned(pr, id, SKILLS), T = skillTier(pr, id);
    const inSlot = pr.skills.indexOf(id);
    panel(4, ry, W - 8, 25, { fill: inSlot >= 0 ? UI.panelHi : UI.panel, top: owned ? rc(T) : null });
    if (owned) icon(id, 16, ry + 18); else alpha(0.3, () => icon(id, 16, ry + 18, { outline: false }));
    text(sk.name.toUpperCase(), 28, ry + 4, owned ? WHITE : R.S[2], { outline: false });
    if (owned && T > 0) text(`T${T}`, 28 + textWidth(sk.name.toUpperCase()) + 4, ry + 4, rc(T), { outline: false });
    const cd = Math.round(sk.cd * (1 - SKILL_TIER_CD * T));
    text(owned ? `${cd}S` : `LV ${sk.unlock}`, W - 8, ry + 4, owned ? R.B[3] : R.R[3], { align: 'right', outline: false });
    text(fitText(sk.desc.toUpperCase(), W - 36), 28, ry + 14, R.S[3], { outline: false });
    if (inSlot >= 0) { rect(6, ry + 2, 7, 9, INK); text(String(inSlot + 1), 7, ry + 3, R.G[3], { outline: false }); }
  }, i => {
    const id = ids[i];
    if (!skillOwned(pr, id, SKILLS)) { A.sfx('deny'); A.toast({ icon: id, text: `LEVEL ${SKILLS[id].unlock} OR FIND THE SKILL ITEM`, pri: 1 }); return; }
    if (G.setSkill(gear.skillSlot, id)) A.sfx('ui'); else A.sfx('deny');
  });
}

registerModal('handpick', { draw: drawHandPick });
registerModal('gearopts', { draw: drawOpts });
