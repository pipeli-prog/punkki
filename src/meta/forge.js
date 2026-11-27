// Forge operations (DESIGN §7 + §18): Upgrade, Empower I–X, Ascend, Socket, Reforge (pick 1 of 3), Salvage /
// Salvage-all, Merge / Merge-all (keeps the best mods), set-token crafting, Sacrifice. Deterministic costs.
// Every op returns a result object (or null) and emits 'forge' { op, … } for the view's reveal animation.
import { RARITIES, MODS, WEAPONS, ARMOR } from '../data/items.js';
import { SETS, SET_SLOTS } from '../data/sets.js';
import { makeItem, itemName, itemPower, salvageValue } from '../sim/loot.js';
import { FORGE, SACRIFICE, bestD } from './data.js';
import { spend, canSpend, track, grant } from './state.js';
import { wt } from './workshop.js';

const find = (pr, id) => pr.items.find(i => i.id === id);
const equippedSlot = (pr, id) => Object.entries(pr.equip).find(([, v]) => v === id)?.[0] || null;
const done = (G, op, data) => { track(G.profile, 'forgeOps'); G.emit?.('forge', { op, ...data }); G.recalc?.(); G.emit?.('save', {}); };

export const modKind = it => it.slot === 'weapon' ? 'weapon' : ARMOR[it.slot] ? 'armor' : null;
export const maxMods = it => !modKind(it) ? 0 : RARITIES[it.r].mods + (modKind(it) === 'armor' && !it.set ? 1 : 0);
export const forgeable = it => !!modKind(it);

// ---------- upgrade ----------
export const upgradeCap = pr => bestD(pr) + FORGE.upgradeOver;
export function upgradeCost(pr, it) { return it.L >= upgradeCap(pr) ? null : { gold: FORGE.upgradeGold(it.L, it.r) }; }
export function upgrade(G, id, times = 1) {
  const pr = G.profile, it = find(pr, id);
  if (!it || !forgeable(it)) return null;
  const L0 = it.L, P0 = itemPower(it);
  let n = 0;
  while (n < times) { const c = upgradeCost(pr, it); if (!c || !spend(G, c, 'forge.upgrade')) break; it.L++; n++; }
  if (!n) return null;
  track(pr, 'upgrades', n);
  const res = { id, L0, L1: it.L, P0, P1: itemPower(it) };
  done(G, 'upgrade', res);
  return res;
}
// how many levels the current gold buys (for the "UPGRADE xN" button)
export function upgradeAffordable(pr, it) {
  let L = it.L, g = pr.gold, n = 0;
  while (L < upgradeCap(pr) && n < 99) { const c = FORGE.upgradeGold(L, it.r); if (g < c) break; g -= c; L++; n++; }
  return n;
}

// ---------- empower I–X ----------
export function empowerCost(it) { const k = it.emp || 0; return k >= FORGE.empowerMax ? null : { gold: FORGE.empowerGold(it.L, it.r, k), shards: FORGE.empowerShards(it.r, k) }; }
export function empower(G, id) {
  const pr = G.profile, it = find(pr, id);
  if (!it || !forgeable(it)) return null;
  const c = empowerCost(it);
  if (!c || !spend(G, c, 'forge.empower')) return null;
  const P0 = itemPower(it);
  it.emp = (it.emp || 0) + 1;
  track(pr, 'empowers');
  const res = { id, emp: it.emp, P0, P1: itemPower(it) };
  done(G, 'empower', res);
  return res;
}

// ---------- ascend: rarity +1 (fodder of the same slot + rarity; mythical → singularity needs a Singularity Core) ----------
export function ascendFodder(pr, it) {
  return pr.items.filter(o => o.id !== it.id && o.slot === it.slot && o.r === it.r && !equippedSlot(pr, o.id));
}
export const forgeCap = pr => FORGE.rarityCap(pr.best?.biome || 1);
export const capped = (pr, it) => it.r < 5 && it.r + 1 > forgeCap(pr); // next rarity not forgeable yet (mythical → singularity: cores)
export function ascendCost(pr, it) {
  if (!forgeable(it) || it.r >= 6 || capped(pr, it)) return null;
  const c = { shards: FORGE.ascendShards(it.r) };
  if (it.r === 5) c.sing = 1;
  return c;
}
export function ascend(G, id, fodderId) {
  const pr = G.profile, it = find(pr, id), fod = find(pr, fodderId);
  const c = it && ascendCost(pr, it);
  if (!c || !fod || !ascendFodder(pr, it).includes(fod)) return null;
  const cost = c.sing ? { shards: c.shards, sing: 1 } : c;
  if (!spend(G, cost, 'forge.ascend')) return null;
  pr.items = pr.items.filter(i => i.id !== fod.id);
  const r0 = it.r, P0 = itemPower(it);
  it.r++;
  track(pr, 'ascends');
  const res = { id, r0, r1: it.r, P0, P1: itemPower(it), fodder: itemName(fod) };
  done(G, 'ascend', res);
  return res;
}

// ---------- socket + reforge (mod roulette) ----------
const pool = (it, exclude = []) => Object.entries(MODS).filter(([mid, m]) => m.kind === modKind(it) && !exclude.includes(mid));
function rollMod(G, it, exclude) {
  const left = pool(it, exclude);
  if (!left.length) return null;
  const [mid] = G.rng.weighted(left, ([, m]) => m.w);
  const t = Math.max(0, Math.min(4, Math.floor(it.r * 0.75) + G.rng.int(-1, 1)));
  return { id: mid, t };
}
// the roulette strip the view spins: random filler tiles + the winner at a fixed index
export function stripFor(G, it, win, n = 28, at = 22) {
  const left = pool(it);
  const out = [];
  for (let i = 0; i < n; i++) out.push(i === at ? win : { id: left[Math.floor(G.rng() * left.length)][0], t: G.rng.int(0, 4) });
  return out;
}
export function socketCost(it) {
  const i = it.mods.length;
  return i >= maxMods(it) ? null : { gems: FORGE.socketGems[i] ?? FORGE.socketGems.at(-1) };
}
export function socket(G, id) {
  const pr = G.profile, it = find(pr, id);
  const c = it && forgeable(it) && socketCost(it);
  if (!c) return null;
  const m = rollMod(G, it, it.mods.map(x => x.id));
  if (!m || !spend(G, c, 'forge.socket')) return null;
  it.mods.push(m);
  track(pr, 'sorcery');
  const res = { id, slot: it.mods.length - 1, mod: m, strip: stripFor(G, it, m) };
  done(G, 'socket', res);
  return res;
}
export const reforgeCost = (it, slot) => ({ gems: FORGE.reforgeGems[slot] ?? FORGE.reforgeGems.at(-1) });
// pay once → 3 options are kept on the profile until you pick (closing the screen never loses them)
export function reforgeOffer(G, id, slot) {
  const pr = G.profile, it = find(pr, id);
  if (!it || !it.mods[slot]) return null;
  if (pr.meta.reforge?.id === id && pr.meta.reforge.slot === slot) return pr.meta.reforge;
  if (!spend(G, reforgeCost(it, slot), 'forge.reforge')) return null;
  const others = it.mods.filter((_, i) => i !== slot).map(m => m.id), opts = [];
  for (let k = 0; k < 3; k++) { const m = rollMod(G, it, [...others, ...opts.map(o => o.id)]); if (m) opts.push(m); }
  pr.meta.reforge = { id, slot, opts, old: it.mods[slot] };
  G.emit?.('forge', { op: 'reforgeOffer', id, slot });
  G.emit?.('save', {});
  return pr.meta.reforge;
}
export function reforgePick(G, i) {
  const pr = G.profile, rf = pr.meta.reforge, it = rf && find(pr, rf.id);
  if (!it || !rf.opts[i]) { pr.meta.reforge = null; return null; }
  const m = i < 0 ? rf.old : rf.opts[i];
  it.mods[rf.slot] = m;
  pr.meta.reforge = null;
  track(pr, 'sorcery');
  const res = { id: it.id, slot: rf.slot, mod: m };
  done(G, 'reforge', res);
  return res;
}

// ---------- salvage ----------
export function salvageAll(G, maxR) {
  const pr = G.profile;
  let n = 0, c = 0;
  for (const it of [...pr.items]) if (it.r <= maxR && !it.set && it.slot !== 'skill' && !equippedSlot(pr, it.id) && !it.lock) { n += G.salvage(it.id, true); c++; }
  if (c) { G.emit('salvage', { n, count: c }); done(G, 'salvageAll', { n, count: c }); }
  return { shards: n, count: c };
}

// ---------- merge: 3 of the same kind + rarity → next rarity, keeps the best mods / empower / level ----------
const mergeKey = it => `${it.slot}|${it.type}|${it.set || ''}|${it.r}`;
export function mergeGroups(pr) {
  const g = {};
  const cap = forgeCap(pr);
  for (const it of pr.items) if (it.r < 6 && it.r < cap) (g[mergeKey(it)] ||= []).push(it);
  return Object.values(g).filter(a => a.length >= FORGE.mergeN).map(a => a.sort((x, y) => !!equippedSlot(pr, y.id) - !!equippedSlot(pr, x.id) || itemPower(y) - itemPower(x)));
}
export const mergeableIds = pr => new Set(mergeGroups(pr).flat().map(i => i.id));
export function merge(G, ids) {
  const pr = G.profile;
  const its = ids.map(id => find(pr, id)).filter(Boolean);
  if (its.length !== FORGE.mergeN || new Set(its.map(mergeKey)).size !== 1 || its[0].r >= 6 || its[0].r >= forgeCap(pr)) return null;
  const base = its.find(i => equippedSlot(pr, i.id)) || its.reduce((a, b) => (b.L > a.L ? b : a));
  const slots = its.map(i => equippedSlot(pr, i.id)).filter(Boolean);
  const r0 = base.r;
  const allMods = its.flatMap(i => i.mods || []).sort((a, b) => b.t - a.t);
  base.r++;
  base.L = Math.max(...its.map(i => i.L));
  base.emp = Math.max(...its.map(i => i.emp || 0));
  const keep = [];
  for (const m of allMods) if (!keep.some(k => k.id === m.id) && keep.length < maxMods(base)) keep.push({ ...m });
  base.mods = keep;
  base.isNew = true;
  pr.items = pr.items.filter(i => i === base || !its.includes(i));
  for (const s of slots) pr.equip[s] = base.id;
  track(pr, 'merges');
  if (base.r >= 5) track(pr, 'mythics');
  const res = { id: base.id, r0, r1: base.r };
  done(G, 'merge', res);
  return res;
}
export function mergeAll(G) {
  const out = [];
  for (let guard = 0; guard < 200; guard++) {
    const g = mergeGroups(G.profile)[0];
    if (!g) break;
    const r = merge(G, g.slice(0, FORGE.mergeN).map(i => i.id));
    if (!r) break;
    out.push(r);
  }
  return out;
}

// ---------- set tokens: 3 → the exact piece you choose ----------
export function craftSet(G, setId, slot) {
  const pr = G.profile;
  if (!SETS[setId] || !SET_SLOTS.includes(slot) || !spend(G, { ['token:' + setId]: FORGE.setCraft }, 'setcraft')) return null;
  const d = bestD(pr);
  const it = makeItem(pr, G.rng, { slot, set: setId, L: d, r: Math.min(4, 2 + Math.floor((d - 1) / 24)) });
  G.addItem ? G.addItem(it) : pr.items.push(it);
  const res = { id: it.id, set: setId, slot };
  done(G, 'craft', res);
  return res;
}

// ---------- sacrifice (old Mending): weapons → base damage pool, armor → base HP pool (capped) ----------
export const sacTier = pr => wt(pr, 'transmute');
export const sacCap = pr => SACRIFICE.cap[sacTier(pr)];
export function sacGain(pr, items) { return items.reduce((s, it) => s + SACRIFICE.gain(it.r) * (1 + (it.emp || 0) * 0.1), 0) * SACRIFICE.mult[sacTier(pr)]; }
export const sacPool = it => it.slot === 'weapon' ? 'dmg' : ARMOR[it.slot] ? 'hp' : null;
export function sacrifice(G, ids) {
  const pr = G.profile;
  const its = ids.map(id => find(pr, id)).filter(i => i && sacPool(i) && !equippedSlot(pr, i.id)).slice(0, SACRIFICE.max);
  if (!its.length) return null;
  const cost = { gold: SACRIFICE.gold(bestD(pr)) };
  if (!spend(G, cost, 'sacrifice')) return null;
  const res = { n: its.length, dmg0: pr.sacrifice.dmg, hp0: pr.sacrifice.hp };
  for (const pool of ['dmg', 'hp']) {
    const g = sacGain(pr, its.filter(i => sacPool(i) === pool));
    pr.sacrifice[pool] = Math.min(sacCap(pr), pr.sacrifice[pool] + g);
  }
  pr.items = pr.items.filter(i => !its.includes(i));
  track(pr, 'sacrificed', its.length);
  if (its.length >= 10) track(pr, 'sacrifice10');
  Object.assign(res, { dmg1: pr.sacrifice.dmg, hp1: pr.sacrifice.hp });
  done(G, 'sacrifice', res);
  return res;
}

// first Forge visit: free shards (DESIGN §4)
export function forgeGift(G, n) {
  const pr = G.profile;
  if (pr.meta.forgeGift) return 0;
  pr.meta.forgeGift = 1;
  return grant(G, 'shards', n, 'forgegift');
}
export { canSpend, itemName, salvageValue, WEAPONS };
