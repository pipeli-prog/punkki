// Shop chests (DESIGN §6 + §18): Gamble, Cardboard, Wood, Iron, Gold, Mythic, Set chests; tiered keys used
// automatically; Key Chest, Lockpick Box and Conduit Chest stockpiles; 1% jackpots; Open-all.
// Results are plain objects for the view's roulette/fan-of-cards reveal.
import { SCALE } from '../data/balance.js';
import { SETS, SET_SLOTS } from '../data/sets.js';
import { BIOMES } from '../data/biomes.js';
import { makeItem, makeSetPiece, itemPower } from '../sim/loot.js';
import { SKILLS } from '../data/skills.js';
import { CHESTS, ITEM_SPLIT, JACKPOT, KEY_CHEST, LOCKPICK, LOCKPICK_SIZES, CONDUIT, CORE_INFUSE, goldScale, bestD } from './data.js';
import { amount, spend, grant, track } from './state.js';
import { skillOwned, noteItem } from './effects.js';
import { WEAPONS } from '../data/items.js';

export const goldUnit = pr => Math.round(SCALE.enemyGold(bestD(pr)) * 3);
const discount = G => Math.min(0.4, G.st?.discount || 0);

export function chestPrice(G, id) {
  const c = CHESTS[id];
  if (c.gems) return { gems: c.gems };
  return { gold: Math.max(1, Math.round(c.price * goldScale(bestD(G.profile)) * (1 - discount(G)))) };
}
// what opening one now would use: 'stock' (stored gamble), 'key', 'pay' or null (can't)
export function payWay(G, id) {
  const pr = G.profile, c = CHESTS[id];
  if (id === 'gamble' && pr.stock.gamble > 0) return 'stock';
  if (c.key && pr.keyring[c.key] > 0) return 'key';
  const p = chestPrice(G, id);
  return Object.entries(p).every(([k, n]) => amount(pr, k) >= n) ? 'pay' : null;
}
export const freeCount = (pr, id) => (id === 'gamble' ? pr.stock.gamble : 0) + (CHESTS[id].key ? pr.keyring[CHESTS[id].key] : 0);

// sets you can roll in a Set chest: sets whose home you have reached (or any piece seen)
export function knownSets(pr) {
  const out = [];
  for (const [n, b] of Object.entries(BIOMES)) if (b.set && SETS[b.set] && +n <= (pr.best?.biome || 1)) out.push(b.set);
  for (const id of Object.keys(SETS)) if (!out.includes(id) && Object.keys(pr.seen?.s || {}).some(k => k.startsWith(id + ':'))) out.push(id);
  return out.length ? out : Object.keys(SETS).slice(0, 1);
}

function rollChestItem(G, odds, L, luck = 0) {
  const pr = G.profile, rng = G.rng;
  const r = rng.weighted(odds.map((_, i) => i).filter(i => odds[i] > 0), i => odds[i] * (1 + luck * 0.5) ** i);
  const u = rng();
  let slot = null, type;
  if (u < ITEM_SPLIT.skill) { slot = 'skill'; const ids = Object.keys(SKILLS); type = rng.weighted(ids, id => skillOwned(pr, id, SKILLS) ? 1 : 2.5); }
  else if (u < ITEM_SPLIT.skill + ITEM_SPLIT.charm) slot = 'charm';
  else if (u < ITEM_SPLIT.skill + ITEM_SPLIT.charm + ITEM_SPLIT.weapon) { slot = 'weapon'; type = rng.pick(Object.keys(WEAPONS).filter(t => !WEAPONS[t].unique)); }
  else slot = rng.pick(SET_SLOTS);
  return makeItem(pr, rng, { slot, type, r, L });
}
// shop items go straight to the bag (the reveal is the feedback; no field drops or toast spam)
const give = (G, it) => { G.profile.items.push(it); noteItem(G.profile, it); return it; };

// Open one chest. Returns { id, items, gold, gems, tokens, nothing, jackpot, way } or null.
export function openChest(G, id, opt = {}) {
  const pr = G.profile, c = CHESTS[id], way = payWay(G, id);
  if (!c || !way) return null;
  if (way === 'stock') pr.stock.gamble--;
  else if (way === 'key') pr.keyring[c.key]--;
  else if (!spend(G, chestPrice(G, id), 'shop.' + id)) return null;
  const res = { id, items: [], gold: 0, gems: 0, tokens: 0, nothing: false, jackpot: false, way };
  const L = bestD(pr), luck = G.st?.luck || 0;
  track(pr, 'chests');
  res.jackpot = id !== 'gamble' && G.rng() < JACKPOT.chance;
  const times = res.jackpot ? JACKPOT.mult : 1;
  if (res.jackpot) { track(pr, 'jackpots'); res.gems += 3; }
  for (let k = 0; k < times; k++) {
    if (id === 'gamble') {
      const u = G.rng() * 100;
      if (u < c.nothing) {
        res.nothing = true;
        const lucky = Object.values(pr.equip).map(i => i && pr.items.find(x => x.id === i)).filter(Boolean).reduce((n, it) => n + it.mods.filter(m => m.id === 'luck').length, 0);
        if (lucky) { res.nothing = false; res.gold += goldUnit(pr) * lucky; res.floor = true; }
      } else if (u < c.nothing + c.gold) res.gold += goldUnit(pr) * 4;
      else res.items.push(give(G, rollChestItem(G, c.odds, L, luck)));
      if (!res.nothing) track(pr, 'gambleWins');
    } else if (id === 'set') {
      const set = opt.set && SETS[opt.set] ? opt.set : G.rng.pick(knownSets(pr));
      res.set = set;
      const owned = new Set(pr.items.filter(i => i.set === set).map(i => i.slot));
      if (owned.size < 4 && G.rng() < 0.5) res.items.push(give(G, makeSetPiece(pr, G.rng, set, L, Math.min(4, 2 + (G.rng() < 0.25)))));
      else { res.tokens += 2; grant(G, 'token:' + set, 2, 'shop.set', true); }
    } else res.items.push(give(G, rollChestItem(G, c.odds, L, luck)));
  }
  if (res.gold) grant(G, 'gold', res.gold, 'shop.' + id, true);
  if (res.gems) grant(G, 'gems', res.gems, 'jackpot', true);
  res.best = res.items.reduce((a, b) => (!a || b.r > a.r || (b.r === a.r && itemPower(b) > itemPower(a)) ? b : a), null);
  G.emit?.('shop', { what: 'open', id, jackpot: res.jackpot });
  return res;
}

// Open-all: keys/stock first, then pay while affordable (max 50). Merged result for one reveal.
export function openAll(G, id, opt = {}, max = 50) {
  const all = { id, items: [], gold: 0, gems: 0, tokens: 0, nothing: 0, jackpot: 0, n: 0 };
  for (let i = 0; i < max; i++) {
    const r = openChest(G, id, opt);
    if (!r) break;
    all.n++; all.items.push(...r.items); all.gold += r.gold; all.gems += r.gems; all.tokens += r.tokens;
    all.nothing += r.nothing ? 1 : 0; all.jackpot += r.jackpot ? 1 : 0;
  }
  if (!all.n) return null;
  all.best = all.items.reduce((a, b) => (!a || b.r > a.r || (b.r === a.r && itemPower(b) > itemPower(a)) ? b : a), null);
  G.emit?.('save', {});
  return all;
}

// ---------- special row ----------
export function openKeyChest(G) {
  const pr = G.profile;
  if (pr.stock.keychest <= 0) return null;
  pr.stock.keychest--;
  const roll = G.rng.weighted(KEY_CHEST, k => k.w);
  const g = roll.give;
  if (g.key) grant(G, 'key:' + g.key, g.n, 'keychest', true);
  if (g.gamble) grant(G, 'gamble', g.gamble, 'keychest', true);
  track(pr, 'chests');
  G.emit?.('save', {});
  return { roll, table: KEY_CHEST };
}

// Lockpick Box: spend 1 lockpick; the minigame (agent D, src/ui/minigames) reports { win, size }.
export function lockpickSize(G) { return G.rng.weighted(LOCKPICK_SIZES, s => s.w); }
export function startLockpick(G) { const pr = G.profile; if (pr.stock.lockpick <= 0) return false; pr.stock.lockpick--; G.emit?.('save', {}); return true; }
export function lockpickReward(G, size, win) {
  const pr = G.profile;
  if (!win) return { lost: true };
  track(pr, 'lockboxes');
  const roll = G.rng.weighted(LOCKPICK[size] || LOCKPICK[2], x => x.w);
  const res = { size, items: [], gold: 0, gems: 0, shards: 0, core: 0 };
  if (roll.gold) { res.gold = roll.gold * goldUnit(pr); grant(G, 'gold', res.gold, 'lockpick', true); }
  if (roll.item != null) res.items.push(give(G, rollChestItem(G, [0, 1, 2, 3, 4, 5].map(i => (i === roll.item ? 1 : 0)), bestD(pr))));
  if (roll.gems) { res.gems = roll.gems; grant(G, 'gems', roll.gems, 'lockpick', true); }
  if (roll.shards) { res.shards = roll.shards; grant(G, 'shards', roll.shards, 'lockpick', true); }
  if (roll.core) { res.core = 1; grant(G, 'core', 1, 'lockpick', true); }
  res.best = res.items[0] || null;
  G.emit?.('save', {});
  return res;
}
// Conduit Chest: spend 1 Unstable Core; perfect rings → rarity tier.
export const infuseCost = pr => ({ shards: CORE_INFUSE(bestD(pr)) });
export function infuseCore(G) { if (!spend(G, infuseCost(G.profile), 'infuse')) return false; grant(G, 'core', 1, 'infuse', true); G.emit?.('save', {}); return true; }
export function startConduit(G) { const pr = G.profile; if (pr.stock.core <= 0) return false; pr.stock.core--; G.emit?.('save', {}); return true; }
export function conduitReward(G, perfects) {
  const r = Math.max(0, Math.min(5, Math.floor((perfects || 0) / CONDUIT.perTier)));
  const it = give(G, rollChestItem(G, [0, 1, 2, 3, 4, 5].map(i => (i === r ? 1 : 0)), bestD(G.profile)));
  track(G.profile, 'chests');
  G.emit?.('save', {});
  return { items: [it], best: it, tier: r };
}
