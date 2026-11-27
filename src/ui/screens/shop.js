// Shop tab (DESIGN §6 + §18): chest cards (Gamble…Set) with tiered keys used automatically, Open-all, ℹ drop
// tables, the special row (Key Chest, Lockpick Box, Conduit Chest: ??? until discovered, practice modes) and the
// merchant entry point. Chest logic: src/meta/shop.js. Reveals: src/ui/meta/reveal.js.
import { registerScreen, registerModal, MODALS } from './registry.js';
import { RARITIES } from '../../data/items.js';
import { SETS } from '../../data/sets.js';
import { CHESTS, CHEST_ORDER, KEY_CHEST, LOCKPICK, LOCKPICK_SIZES, CONDUIT, TAB_UNLOCK } from '../../meta/data.js';
import { chestPrice, payWay, freeCount, openChest, openAll, openKeyChest, knownSets, startLockpick, lockpickReward, lockpickSize, startConduit, conduitReward, infuseCore, infuseCost } from '../../meta/shop.js';
import { canSpend } from '../../meta/state.js';
import { A, rect, text, icon, region, alpha, panel, button, fitText, textBox, wrap, clamp } from '../kit.js';
import { R, INK, WHITE, UI, fmt, screenBg, chip, costLabel, rc, infoButton } from '../meta/ui.js';
import { reveal } from '../meta/reveal.js';
import { itemName } from '../../sim/loot.js';
import '../meta/art.js';

export const shopHooks = { merchant: null }; // agent D: shopHooks.merchant = { label?, open(), locked?() → text|null }
const S = { info: null, pickSet: null };

function chestCard(id, x, y, w, h) {
  const G = A.game, pr = G.profile, c = CHESTS[id];
  const way = payWay(G, id), free = freeCount(pr, id);
  const pressed = A.pressed && A.pressed.x === x && A.pressed.y === y;
  panel(x, y, w, h, { fill: pressed ? UI.panelEdge : UI.panel, top: rc([0, 0, 1, 2, 4, 5, 3][CHEST_ORDER.indexOf(id)]) });
  const bob = way && Math.floor(A.t * 2 + x) % 4 === 0 ? -1 : 0;
  icon(c.icon, x + 10, y + 14 + bob, {});
  text(fitText(c.name.toUpperCase(), w - 22), x + 19, y + 4, WHITE, { outline: false });
  if (free) text(`${free} FREE`, x + 19, y + 13, R.M[3], { outline: false });
  else costLabel(chestPrice(G, id), x + 19, y + 13, { align: 'left' });
  const bw = Math.floor((w - 22) / 2), by = y + h - 15;
  infoButton(x + w - 12, by + 1, () => { S.info = id; A.modal = 'chestinfo'; });
  button(x + 3, by, bw, 12, 'OPEN', () => doOpen(id, false), { variant: way ? (id === 'mythic' || id === 'set' ? 'blue' : 'gold') : 'dim', disabled: !way });
  button(x + 6 + bw, by, bw, 12, 'ALL', () => doOpen(id, true), { variant: way ? 'green' : 'dim', disabled: !way });
}

function doOpen(id, all) {
  const G = A.game;
  if (id === 'set' && !S.chosenSet) {
    const sets = knownSets(G.profile);
    if (sets.length > 1) { S.pickSet = { all }; A.modal = 'setpick'; return; }
    S.chosenSet = sets[0];
  }
  const opt = { set: S.chosenSet };
  S.chosenSet = null;
  const res = all ? openAll(G, id, opt) : openChest(G, id, opt);
  if (!res) { A.sfx('deny'); return; }
  A.sfx('chest');
  G.emit('save', {});
  const c = CHESTS[id];
  reveal('chest', { ...res, n: res.n || 1, nothing: res.n ? res.nothing : (res.nothing ? 1 : 0), jackpot: !!res.jackpot, odds: c.odds, fast: all, title: all ? `OPENING ${res.n} ${c.name.toUpperCase()} CHESTS` : `${c.name.toUpperCase()} CHEST` });
}

// ---------- special row ----------
function specialCard(kind, x, y, w, h) {
  const G = A.game, pr = G.profile;
  const def = {
    key: { name: 'KEYS', icon: 'keychest', n: pr.stock.keychest, seen: pr.seen.ch.key || pr.stock.keychest > 0, how: 'LEVEL UP' },
    lockpick: { name: 'LOCKBOX', icon: 'ch_lockbox', n: pr.stock.lockpick, seen: pr.seen.ch.lockpick || pr.stock.lockpick > 0, how: 'TREASURE' },
    conduit: { name: 'CONDUIT', icon: 'ch_conduit', n: pr.stock.core, seen: pr.seen.ch.conduit || pr.stock.core > 0, how: canSpend(pr, infuseCost(pr)) ? 'INFUSE' : 'BOSSES' },
  }[kind];
  const pressed = A.pressed && A.pressed.x === x && A.pressed.y === y;
  panel(x, y, w, h, { fill: pressed ? UI.panelEdge : UI.panel, top: def.seen ? R.T[2] : UI.panelEdge });
  if (!def.seen) {
    alpha(0.9, () => icon(def.icon, x + w / 2, y + 19, { outline: false }));
    alpha(0.85, () => rect(x + w / 2 - 7, y + 9, 14, 11, INK));
    text('???', x + w / 2, y + 23, R.S[2], { align: 'center', outline: false });
    text('LOCKED', x + w / 2, y + 32, R.S[2], { align: 'center', outline: false });
    region(x, y, w, h, { onTap: () => { A.sfx('deny'); A.toast({ icon: 'question', text: 'NOT DISCOVERED YET', pri: 1 }); }, button: true });
    return;
  }
  const bob = def.n > 0 ? Math.round(Math.sin(A.t * 4 + x) * 1) : 0;
  icon(def.icon, x + w / 2, y + 19 + bob, {});
  text(fitText(def.name, w - 4), x + w / 2, y + 23, WHITE, { align: 'center', outline: false });
  text(def.n > 0 ? `X${def.n}` : def.how, x + w / 2, y + 32, def.n > 0 ? R.M[3] : R.S[2], { align: 'center', outline: false });
  if (kind !== 'key') infoButton(x + w - 11, y + 3, () => { S.info = kind; A.modal = 'chestinfo'; });
  region(x, y, w - (kind !== 'key' ? 12 : 0), h, { onTap: () => openSpecial(kind), button: true });
}

// Lockpick / Conduit minigames live in src/ui/minigames (agent D). Guarded: if missing, the box resolves instantly.
let MG = null;
import('../minigames/index.js').then(m => { MG = m; }).catch(() => { MG = null; });
const startMG = (id, opts) => {
  const f = MG?.startMinigame || globalThis.startMinigame || A.startMinigame;
  if (typeof f !== 'function') return false;
  try { f(id, opts); return true; } catch { return false; }
};

function openSpecial(kind, practice = false) {
  const G = A.game;
  if (kind === 'key') {
    const res = openKeyChest(G);
    if (!res) { A.sfx('deny'); A.toast({ icon: 'keychest', text: 'KEY CHESTS COME FROM LEVEL-UPS', pri: 1 }); return; }
    reveal('keychest', res);
    return;
  }
  if (kind === 'lockpick') {
    if (!practice && !startLockpick(G)) { A.sfx('deny'); A.toast({ icon: 'lockpick', text: 'NO LOCKPICKS: TREASURE ROOMS, MERCHANT', pri: 1 }); return; }
    const sz = lockpickSize(G);
    const done = res => {
      if (practice) return [{ icon: 'lockpick', text: 'PRACTICE: NOTHING LOST', col: '#8fd0ff' }];
      const win = !!(res?.ok ?? res?.win ?? res?.success);
      const size = res?.size ?? res?.grid ?? sz.size;
      const r = lockpickReward(G, size, win);
      if (r.lost) return [{ icon: 'lockpick', text: 'THE LOCKPICK SNAPPED', col: '#e04646' }];
      return rewardLines(r, !inMG);
    };
    let inMG = startMG('lockpick', { tier: sz.size, size: sz.size, time: sz.time, practice, onDone: done });
    if (!inMG) done({ ok: true, size: sz.size });
    return;
  }
  if (kind === 'conduit') {
    if (!practice && G.profile.stock.core <= 0) {
      // no core: infuse one from shards (two taps), the late-game shard sink
      const c = infuseCost(G.profile);
      if (!canSpend(G.profile, c)) { A.sfx('deny'); A.toast({ icon: 'core', text: `NO CORES: BOSSES, OR ${fmt(c.shards)} SHARDS`, pri: 1 }); return; }
      if (!(S.infuseArmed && A.t - S.infuseArmed < 3)) { S.infuseArmed = A.t; A.sfx('ui'); A.toast({ icon: 'shard', text: `TAP AGAIN: ${fmt(c.shards)} SHARDS > CORE`, pri: 2 }); return; }
      S.infuseArmed = 0; infuseCore(G); A.sfx('forge');
    }
    if (!practice && !startConduit(G)) { A.sfx('deny'); A.toast({ icon: 'core', text: 'NO UNSTABLE CORES: BOSSES, MERCHANT', pri: 1 }); return; }
    const done = res => {
      const n = res?.hits ?? res?.perfects ?? res?.successes ?? (typeof res === 'number' ? res : 4);
      if (practice) return [{ icon: 'core', text: `PRACTICE: ${n} PERFECT`, col: '#8fd0ff' }];
      const r = conduitReward(G, res?.tier != null ? res.tier * 2 : n);
      return rewardLines({ ...r, n: 1 }, !inMG);
    };
    let inMG = startMG('conduit', { tier: 0, rounds: CONDUIT.rounds, practice, onDone: done });
    if (!inMG) done({ hits: 2 + Math.floor(Math.random() * 6) });
  }
}
// reward → lines for the minigame result screen (or a reveal when the minigame module is missing)
function rewardLines(r, show) {
  A.game.emit('save', {});
  if (show) reveal('chest', { items: r.items || [], best: r.best, gold: r.gold || 0, gems: r.gems || 0, tokens: 0, n: 1, title: 'REWARD', odds: [30, 30, 20, 12, 6, 2] });
  const out = [];
  for (const it of r.items || []) out.push({ item: it, text: itemName(it).toUpperCase(), col: rc(it.r) });
  if (r.gold) out.push({ icon: 'coin', text: `+${fmt(r.gold)} GOLD`, col: '#ffe58a' });
  if (r.gems) out.push({ icon: 'gem', text: `+${r.gems} GEMS`, col: '#8fd0ff' });
  if (r.shards) out.push({ icon: 'shard', text: `+${r.shards} SHARDS`, col: '#d89aff' });
  if (r.core) out.push({ icon: 'core', text: '+1 UNSTABLE CORE', col: '#ff8a2a' });
  return out;
}

// ---------- screen ----------
function drawShop(bg) {
  const { W, L } = A, G = A.game, pr = G.profile;
  screenBg(bg);
  let y = L.FIELD + 3;
  chip('gold', 3, y, 50); chip('gems', 55, y, 34);
  // keys: four tiny counters
  let kx = 92;
  for (const k of ['wood', 'iron', 'gold', 'mythic']) {
    const n = pr.keyring[k] || 0;
    alpha(n ? 1 : 0.35, () => icon('key_' + k, kx + 5, y + 8, { outline: false }));
    text(String(Math.min(99, n)), kx + 11, y + 2, n ? WHITE : R.S[2], { outline: false });
    kx += n > 9 ? 19 : 17;
  }
  region(92, y, W - 92, 11, { onTap: () => { A.curInfo = 'key:wood'; A.modal = 'curinfo'; A.sfx('ui'); }, button: true });
  y += 15;
  const cw = Math.floor((W - 9) / 2), ch = 44;
  CHEST_ORDER.forEach((id, i) => chestCard(id, 3 + (i % 2) * (cw + 3), y + Math.floor(i / 2) * (ch + 3), cw, ch));
  // 7th card slot: merchant entry
  const mx = 3 + cw + 3, my = y + 3 * (ch + 3);
  merchantCard(mx, my, cw, ch);
  y += 4 * (ch + 3) + 2;
  rect(4, y + 3, W - 8, 1, UI.panelEdge);
  y += 9;
  const sw = Math.floor((W - 12) / 3), sh = Math.min(44, L.TABS - y - 3);
  ['key', 'lockpick', 'conduit'].forEach((k, i) => specialCard(k, 3 + i * (sw + 3), y, sw, sh));
}

function merchantCard(x, y, w, h) {
  const G = A.game, pr = G.profile;
  const hook = shopHooks.merchant;
  const has = hook || MODALS.merchant;
  const lock = hook?.locked?.() ?? ((pr.best?.biome || 1) < 2 && !(pr.stats.bosses > 0) ? 'BEAT THE RAT KING' : null);
  panel(x, y, w, h, { fill: UI.panel, top: R.V[2] });
  icon('ch_merchant', x + 10, y + 16, {});
  text('MERCHANT', x + 19, y + 4, has && !lock ? WHITE : R.S[3], { outline: false });
  const lbl = lock || (typeof hook?.label === 'function' ? hook.label() : hook?.label);
  if (lbl) textBox(lbl, x + 19, y + 13, w - 22, 10, R.S[3], { maxLines: 1 });
  button(x + 3, y + h - 15, w - 6, 12, lock ? 'LOCKED' : 'VISIT', () => {
    if (hook?.open) hook.open(); else if (MODALS.merchant) A.modal = 'merchant';
    else A.toast({ icon: 'bag', text: 'MEET HIM BEHIND A MERCHANT DOOR', pri: 1 });
  }, { variant: 'blue', disabled: !!lock });
}

// ---------- ℹ drop-rate tables + practice ----------
function drawInfo() {
  const { W, L } = A, id = S.info;
  const k = Math.min(1, (A.t - (A.modalT || 0)) / 0.15);
  alpha(0.75 * k, () => rect(0, 0, W, A.H, INK));
  region(0, 0, W, A.H, { onTap: () => { A.modal = null; } });
  const x = 6, w = W - 12, h = 196, y = Math.round(L.FIELD + 20 + (1 - k) * 20);
  panel(x, y, w, h, { fill: UI.panel, top: R.B[3] });
  region(x, y, w, h, { onTap: () => {} });
  let yy = y + 6;
  const row = (a, b, c = WHITE) => { text(fitText(a, w - 50), x + 8, yy, c, { outline: false }); text(b, x + w - 8, yy, WHITE, { align: 'right', outline: false }); yy += 9; };
  if (CHESTS[id]) {
    const c = CHESTS[id];
    icon(c.icon, x + 12, yy + 9, {});
    text(`${c.name.toUpperCase()} CHEST`, x + 22, yy + 1, R.B[3], { outline: false });
    yy += 14;
    if (id === 'set') { textBox('PICK ONE OF YOUR SETS: 50% A PIECE YOU ARE MISSING (RARE+), OTHERWISE 2 SET TOKENS.', x + 8, yy, w - 16, 40, WHITE); yy += 44; }
    else {
      if (c.nothing) row('NOTHING', c.nothing + '%', R.S[3]);
      if (c.gold) row('GOLD', c.gold + '%', R.G[3]);
      c.odds.forEach((o, i) => { if (o > 0) row(RARITIES[i].name.toUpperCase(), o + '%', rc(i)); });
    }
    yy += 3;
    textBox(`${c.key ? `${c.key.toUpperCase()} KEYS OPEN IT FREE (USED FIRST). ` : ''}ITEMS: LEVEL = YOUR BEST ROOM. 15% SKILLS. 1% JACKPOT: X3 + GEMS.${c.info ? ' ' + c.info : ''}`, x + 8, yy, w - 16, 46, R.S[3]);
  } else if (id === 'lockpick') {
    icon('ch_lockbox', x + 12, yy + 9, {}); text('LOCKPICK BOX', x + 22, yy + 1, R.B[3], { outline: false }); yy += 14;
    textBox('TAP THE HIDDEN ORDER BEFORE TIME RUNS OUT. COSTS 1 LOCKPICK; A FAIL SNAPS IT.', x + 8, yy, w - 16, 20, R.S[3]); yy += 22;
    for (const s of LOCKPICK_SIZES) {
      const t = LOCKPICK[s.size], tot = t.reduce((a, b) => a + b.w, 0);
      row(`${s.size}X${s.size}  ${s.time}S`, s.w + '%', R.G[3]);
      text(fitText(t.map(e => `${Math.round(e.w / tot * 100)}% ${e.gold ? 'GOLD X' + e.gold : e.item != null ? RARITIES[e.item].name.toUpperCase() : e.gems ? e.gems + ' GEMS' : e.shards ? e.shards + ' SHARDS' : 'CORE'}`).join(', '), w - 16), x + 8, yy, R.S[3], { outline: false });
      yy += 10;
    }
  } else if (id === 'conduit') {
    icon('ch_conduit', x + 12, yy + 9, {}); text('CONDUIT CHEST', x + 22, yy + 1, R.B[3], { outline: false }); yy += 14;
    textBox('TAP WHEN THE SHRINKING RING MEETS THE TARGET. EVERY 2 PERFECTS RAISE THE RARITY. COSTS 1 UNSTABLE CORE.', x + 8, yy, w - 16, 30, R.S[3]); yy += 32;
    for (let r = 0; r <= 5; r++) row(`${r * 2}+ PERFECT`, RARITIES[r].name.toUpperCase(), rc(r));
  }
  const by = y + h - 18;
  if (id === 'lockpick' || id === 'conduit') {
    const bw = Math.floor((w - 12) / 2);
    button(x + 4, by, bw, 14, 'PRACTICE', () => { A.modal = null; openSpecial(id, true); }, { variant: 'green' });
    button(x + 8 + bw, by, bw, 14, 'CLOSE', () => { A.modal = null; }, { variant: 'dim' });
  } else button(x + 4, by, w - 8, 14, 'CLOSE', () => { A.modal = null; }, { variant: 'dim' });
}

function drawSetPick() {
  const { W, L } = A, pr = A.game.profile;
  alpha(0.75, () => rect(0, 0, W, A.H, INK));
  region(0, 0, W, A.H, { onTap: () => { A.modal = null; } });
  const sets = knownSets(pr), x = 6, w = W - 12, h = 24 + sets.length * 18 + 20, y = L.FIELD + 30;
  panel(x, y, w, h, { fill: UI.panel, top: R.V[3] });
  text('SET', W / 2, y + 6, R.V[3], { align: 'center' });
  sets.forEach((s, i) => {
    const own = pr.items.filter(it => it.set === s).length;
    button(x + 4, y + 18 + i * 18, w - 8, 15, `${SETS[s].short.toUpperCase()}  ${Math.min(4, own)}/4  T${pr.tokens[s] || 0}`, () => { A.modal = null; S.chosenSet = s; doOpen('set', S.pickSet?.all); }, { variant: 'blue' });
  });
  button(x + 4, y + h - 18, w - 8, 14, 'CANCEL', () => { A.modal = null; }, { variant: 'dim' });
}

registerModal('chestinfo', { draw: drawInfo });
registerModal('setpick', { draw: drawSetPick });
registerScreen('shop', {
  label: 'SHOP', icon: 'coin', order: 40, draw: drawShop,
  lock: () => (A.game.profile.level < TAB_UNLOCK.shop.level ? TAB_UNLOCK.shop.text : null),
  badge: () => { const pr = A.game.profile; return pr.stock.keychest > 0 || Object.values(pr.keyring).some(n => n > 0); },
});
export { openSpecial };
