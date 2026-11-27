// Minigame rewards (sim side). grantMinigame(G, id, result) → reward lines for the result card.
// Used by the minigame overlay when the caller passes no onDone (e.g. the Shop's Lockpick Box / Conduit Chest).
import { LOCKPICK } from '../../meta/data.js';
import { RARITIES } from '../../data/items.js';
import { giveItem, giveGold, giveGems, giveShards, giveCur, goldUnit, bestD } from './common.js';

const d = G => (G.run ? G.d : bestD(G.profile));
const LOCK_TABLE = {
  2: LOCKPICK?.[2] || [{ w: 40, gold: 5 }, { w: 30, item: 0 }, { w: 19, item: 1 }, { w: 10, gems: 1 }, { w: 1, shards: 25 }],
  3: LOCKPICK?.[3] || [{ w: 40, gold: 10 }, { w: 30, item: 2 }, { w: 14, item: 3 }, { w: 14, gems: 3 }, { w: 2, shards: 60 }],
  4: LOCKPICK?.[4] || [{ w: 34, gold: 20 }, { w: 30, item: 3 }, { w: 15, item: 4 }, { w: 15, gems: 5 }, { w: 3, shards: 120 }, { w: 2, shards: 250 }, { w: 1, core: 1 }],
};

function rollTable(G, rows, lines, rolls = 1) {
  for (let i = 0; i < rolls; i++) {
    const r = G.rng.weighted(rows, x => x.w);
    if (r.gold) giveGold(G, goldUnit(d(G)) * r.gold, lines);
    if (r.item != null) giveItem(G, { r: r.item }, lines);
    if (r.gems) giveGems(G, r.gems, lines);
    if (r.shards) giveShards(G, r.shards, lines);
    if (r.core) giveCur(G, 'core', r.core, lines, 'UNSTABLE CORE', 'core', '#d89aff');
  }
}

// Lockpick: the table by grid size, plus a guaranteed gold purse; a flawless pick rolls twice.
export function lockpickReward(G, res, lines = []) {
  if (!res.ok) return lines;
  giveGold(G, goldUnit(d(G)) * [2, 4, 8][res.tier ?? 0], lines);
  rollTable(G, LOCK_TABLE[res.size] || LOCK_TABLE[2], lines, res.mistakes ? 1 : 2);
  return lines;
}
// Conduit: one item of the reached tier; 10-11 perfects add gems on top of the legendary.
export function conduitReward(G, res, lines = []) {
  giveItem(G, { r: res.tier }, lines);
  if (res.hits >= 10 && res.hits < 12) giveGems(G, 2, lines);
  return lines;
}
export function grantMinigame(G, id, res) {
  if (!G || res.practice || res.skipped) return [];
  const lines = [];
  if (id === 'lockpick') lockpickReward(G, res, lines);
  else if (id === 'conduit') conduitReward(G, res, lines);
  else if (id === 'cups' && res.payout > 0) giveGold(G, res.payout, lines);
  else if (id === 'rocks') giveGold(G, goldUnit(d(G)) * 0.6 * res.smashed, lines);
  G.emit?.('save', {});
  return lines;
}

const pct = rows => { const t = rows.reduce((s, r) => s + r.w, 0); return r => `${Math.round(r.w / t * 1000) / 10}%`; };
const label = r => (r.gold ? `GOLD x${r.gold}` : r.item != null ? `${RARITIES[r.item].name.toUpperCase()} ITEM` : r.gems ? `${r.gems} GEMS` : r.shards ? `${r.shards} SHARDS` : r.core ? 'UNSTABLE CORE' : '?');
export const MINIGAME_INFO = {
  lockpick: [2, 3, 4].flatMap(n => { const f = pct(LOCK_TABLE[n]); return [`${n}x${n} LOCK (+GOLD PURSE)`, ...LOCK_TABLE[n].map(r => ` ${label(r)} ${f(r)}`)]; }),
  conduit: ['PERFECTS  REWARD', '0-1  COMMON', '2-3  UNCOMMON', '4-5  RARE', '6-7  EPIC', '8-11 LEGENDARY', '12   MYTHICAL', '10-11: +2 GEMS'],
};
