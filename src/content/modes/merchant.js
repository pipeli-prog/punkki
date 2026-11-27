// The Merchant (DESIGN §1, §18): unlocks after the biome 1 boss; a door (max once per biome, at choice points)
// and his own screen from the Shop. Restocks every 12 rooms. Invest gold for extra slots (250/500/1000 ×
// price scale) and gems for a guaranteed rare/epic/legendary good at the next restock. SOLD OUT tags.
// Merch Fan (Workshop) adds slots. Goods = the V52 list (keys, lockpicks, rift keys, shards, candy, cores,
// healing, belt consumables, a door-skip token, capped gem/gold exchange).
import { registerRoomType } from '../../data/registry.js';
import { RUNFLOW, planEntry } from '../../sim/runflow.js';
import { M, ws, priceScale, grant, spend, canSpend, giveCandy, giveShards, bestD, track } from './common.js';
import { CONSUMABLES, addConsumable, beltFree } from './belt.js';
import { giveRiftKey, riftUnlocked } from './rifts.js';

export const merchantUnlocked = pr => (pr.best?.biome || 1) >= 2;
RUNFLOW.merchantOk = G => merchantUnlocked(G.profile);
RUNFLOW.noseLevel = G => (G.st?.doors3 ? 3 : ws(G.profile, 'nose'));

export const MERCH = { restockRooms: 12, baseSlots: 3, investGold: [250, 500, 1000], investGems: [1, 3, 5], weights: [100, 60, 30, 12, 4], exchange: { gems: 10, gold: 5000 } };
// price: { gold } is scaled by priceScale, { gems } is not
export const GOODS = {
  key_wood: { name: 'Wood Key', icon: 'key', r: 0, price: { gold: 300 }, give: G => grant(G, 'key:wood', 1) },
  key_iron: { name: 'Iron Key', icon: 'key', r: 1, price: { gold: 700 }, give: G => grant(G, 'key:iron', 1) },
  key_gold: { name: 'Gold Key', icon: 'key', r: 2, price: { gold: 1500 }, give: G => grant(G, 'key:gold', 1) },
  pick1: { name: 'Lockpick', icon: 'lockpick', r: 0, price: { gold: 300 }, give: G => grant(G, 'lockpick', 1) },
  pick2: { name: '2 Lockpicks', icon: 'lockpick', r: 1, price: { gold: 500 }, give: G => grant(G, 'lockpick', 2) },
  pick3: { name: '3 Lockpicks', icon: 'lockpick', r: 2, price: { gold: 650 }, give: G => grant(G, 'lockpick', 3) },
  rk_rare: { name: 'Rare Rift Key', icon: 'riftkey', r: 1, price: { gold: 1000 }, needs: pr => riftUnlocked(pr), give: G => giveRiftKey(G, 'rare', 'merchant') },
  rk_epic: { name: 'Epic Rift Key', icon: 'riftkey', r: 3, price: { gold: 5000 }, needs: pr => riftUnlocked(pr), give: G => giveRiftKey(G, 'epic', 'merchant') },
  rk_leg: { name: 'Legendary Rift Key', icon: 'riftkey', r: 4, price: { gold: 10000 }, needs: pr => riftUnlocked(pr), give: G => giveRiftKey(G, 'legendary', 'merchant') },
  rk_myth: { name: 'Mythic Rift Key', icon: 'riftkey', r: 4, price: { gems: 30 }, needs: pr => !!M(pr).abyss?.unlocked, give: G => giveRiftKey(G, 'mythic', 'merchant') },
  shards: { name: 'Shard Pouch', icon: 'shard', r: 2, price: { gold: 2500 }, give: G => giveShards(G, 40 + 5 * bestD(G.profile)) },
  candy: { name: 'Mystery Candy', icon: 'candy', r: 3, price: { gems: 5 }, give: G => giveCandy(G) },
  core: { name: 'Unstable Core', icon: 'core', r: 2, price: { gold: 1000 }, give: G => grant(G, 'core', 1) },
  skip: { name: 'Door-Skip Token', icon: 'skip', r: 1, price: { gold: 2000 }, desc: 'Skip one fight room', give: G => { M(G.profile).skips = (M(G.profile).skips || 0) + 1; } },
  gemx: { name: 'Gem Exchange', icon: 'coin', r: 1, price: { gems: 10 }, cap: 'gems', desc: '10 gems for gold', give: G => grant(G, 'gold', MERCH.exchange.gold * priceScale(G.profile)) },
  goldx: { name: 'Gold Exchange', icon: 'gem', r: 1, price: { gold: 5000 }, cap: 'gold', desc: 'Gold for 10 gems', give: G => grant(G, 'gems', 10) },
};
for (const [id, c] of Object.entries(CONSUMABLES)) GOODS['c_' + id] = { name: c.name, short: c.short, icon: c.icon, r: c.r, price: { gold: c.price }, desc: c.desc, consumable: id, give: G => addConsumable(G, id) };

export const goodPrice = (pr, g) => (g.price.gems ? { gems: g.price.gems } : { gold: Math.round(g.price.gold * priceScale(pr)) });
export const slotCount = pr => MERCH.baseSlots + Math.min(3, ws(pr, 'merch'));
export const investCost = (pr, kind) => { const inv = M(pr).merchant.invest; return kind === 'slots' ? (inv.slots >= 3 ? null : { gold: Math.round(MERCH.investGold[inv.slots] * priceScale(pr)) }) : (inv.rarity >= 3 ? null : { gems: MERCH.investGems[inv.rarity] }); };
export const roomsToRestock = pr => Math.max(0, M(pr).merchant.restockAt - (pr.stats.rooms || 0));

export function restock(G, force = false) {
  const pr = G.profile, ms = M(pr).merchant;
  if (!force && ms.stock.length && roomsToRestock(pr) > 0) return false;
  const rng = G.rng, n = slotCount(pr) + ms.invest.slots, want = ms.invest.rarity ? ms.invest.rarity + 1 : 0; // 2 rare, 3 epic, 4 legendary
  const pool = Object.entries(GOODS).filter(([, g]) => !g.needs || g.needs(pr));
  const stock = [];
  if (want) { const top = pool.filter(([id, g]) => g.r >= want); if (top.length) stock.push(rng.pick(top)[0]); }
  const cons = pool.filter(([, g]) => g.consumable);
  if (!stock.some(id => GOODS[id].consumable)) stock.push(rng.pick(cons)[0]);
  while (stock.length < n) {
    const left = pool.filter(([id]) => !stock.includes(id));
    if (!left.length) break;
    stock.push(rng.weighted(left, ([, g]) => MERCH.weights[g.r])[0]);
  }
  ms.stock = stock.slice(0, Math.max(n, stock.length)).map(id => ({ id, sold: false, guaranteed: want && GOODS[id].r >= want }));
  ms.restockAt = (pr.stats.rooms || 0) + MERCH.restockRooms;
  ms.invest = { slots: 0, rarity: 0 }; ms.exch = { gems: 0, gold: 0 };
  ms.lastRestock = G.time;
  G.emit('restock', {});
  return true;
}

export function buyGood(G, i) {
  const pr = G.profile, ms = M(pr).merchant, s = ms.stock[i];
  if (!s || s.sold) return 'sold';
  const g = GOODS[s.id], cost = goodPrice(pr, g);
  if (g.consumable && beltFree(pr) < 0) return 'belt';
  if (g.cap && ms.exch[g.cap] >= 1) return 'cap';
  if (!canSpend(pr, cost) || !spend(G, cost, 'merchant')) return 'cost';
  g.give(G);
  if (g.cap) ms.exch[g.cap]++;
  s.sold = true;
  track(pr, 'merchantBuys');
  G.emit('buy', { id: s.id, i });
  G.emit('save', {});
  return 'ok';
}
export function invest(G, kind) {
  const pr = G.profile, cost = investCost(pr, kind), inv = M(pr).merchant.invest;
  if (!cost || !spend(G, cost, 'merchant')) return false;
  inv[kind]++;
  G.emit('invest', { kind, n: inv[kind] });
  G.emit('save', {});
  return true;
}
export function useSkip(G) {
  const run = G.run, m = M(G.profile);
  const next = planEntry(run, run.room + 1);
  if (!run || run.phase !== 'doors' || !(m.skips > 0) || !next || next.choice || next.type !== 'fight' || run.room + 2 > run.plan.length) return false;
  m.skips--;
  next.took = { type: 'skip' };
  run.history.push(run.type);
  run.room++; run.type = 'skip';
  G.emit('skipdoor', {});
  G.makeDoors();
  return true;
}

registerRoomType('merchant', {
  compose: () => [],
  onIntroEnd(G) {
    const ms = M(G.profile).merchant;
    restock(G);
    ms.met = (ms.met || 0) + 1;
    G.run.phase = 'merchant';
    G.emit('merchant', {});
  },
});
export function leaveMerchant(G) {
  const run = G.run;
  if (!run || run.phase !== 'merchant') return false;
  run.roomTimes.push({ room: run.room, type: run.type, t: run.roomTime });
  G.makeDoors();
  return true;
}
