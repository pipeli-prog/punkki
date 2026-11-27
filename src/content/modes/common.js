// Modes pack (agent D): rifts, abyss, events, merchant, consumable belt, bounty board, variants, extra boons.
// Shared helpers (sim side, DOM-free).
import { SCALE, fmt } from '../../data/balance.js';
import { registerProfileField } from '../../data/registry.js';
import { grant as metaGrant, spend as metaSpend, canSpend, amount, track as metaTrack } from '../../meta/state.js';
import { bestD as metaBestD } from '../../meta/data.js';
import { makeItem, itemName } from '../../sim/loot.js';
import { RARITY } from '../../gfx/palette.js';
import { RARITIES } from '../../data/items.js';

// save: everything this pack persists lives under profile.modes (namespaced, back-filled on load)
registerProfileField('modes', () => ({
  belt: [null, null, null], skips: 0,
  riftKeys: { rare: 0, epic: 0, legendary: 0, mythic: 0 },
  rifts: { cleared: { rare: 0, epic: 0, legendary: 0, mythic: 0 }, heat: [], bestHeat: 0, lastTier: 'rare' },
  abyss: { unlocked: false, best: 0, checkpoint: 0 },
  merchant: { stock: [], restockAt: 0, invest: { slots: 0, rarity: 0 }, exch: { gems: 0, gold: 0 }, met: 0, lastRestock: 0 },
  bounty: { cards: {}, wait: {}, done: { common: 0, rare: 0, legendary: 0 } },
  shiny: { on: true },
  seen: { events: {} },
}));
export const M = pr => {
  const m = pr.modes ||= {};
  m.belt ||= [null, null, null]; m.riftKeys ||= { rare: 0, epic: 0, legendary: 0, mythic: 0 };
  m.rifts ||= { cleared: { rare: 0, epic: 0, legendary: 0, mythic: 0 }, heat: [], bestHeat: 0, lastTier: 'rare' };
  m.abyss ||= { unlocked: false, best: 0, checkpoint: 0 };
  m.merchant ||= { stock: [], restockAt: 0, invest: { slots: 0, rarity: 0 }, exch: { gems: 0, gold: 0 }, met: 0 };
  m.bounty ||= { cards: {}, wait: {}, done: { common: 0, rare: 0, legendary: 0 } };
  m.shiny ||= { on: true }; m.seen ||= { events: {} };
  return m;
};

// Workshop levels are bought in the Workshop (src/meta/workshop.js); this pack only reads them.
export const ws = (pr, id) => pr.workshop?.[id] || 0;
export const bestD = pr => metaBestD(pr);
// Gold prices scale with your progress so the merchant/bounties stay meaningful (1× at the end of biome 1).
export const priceScale = pr => Math.max(1, 0.6 * SCALE.enemyGold(bestD(pr)) / SCALE.enemyGold(12));
export const goldUnit = d => SCALE.enemyGold(d) * 4; // one "gold ×1" reward unit at room index d

export const grant = (G, cur, n, src = 'modes', quiet = true) => metaGrant(G, cur, Math.round(n), src, quiet);
export const spend = (G, cost, src = 'modes') => metaSpend(G, cost, src);
export { canSpend, amount };
export const track = (pr, k, n = 1) => metaTrack(pr, k, n);

// Reward lines for the result cards / summaries: { icon | item, text, col }
export const rarityCol = r => RARITY[RARITIES[r]?.id] || RARITY.common;
export function giveItem(G, spec, lines) {
  const it = makeItem(G.profile, G.rng, { L: Math.max(1, Math.round(G.run ? G.d : bestD(G.profile))), biome: G.run?.biome || 1, ...spec });
  G.addItem(it);
  lines?.push({ item: it, text: itemName(it).toUpperCase(), col: rarityCol(it.r) });
  return it;
}
export function giveGold(G, n, lines, src) {
  const before = G.profile.gold;
  if (G.gainGold) G.gainGold(Math.max(1, n), src); else grant(G, 'gold', n);
  const got = G.profile.gold - before;
  lines?.push({ icon: 'coin', text: `+${fmtN(got)} GOLD`, col: '#ffe58a' });
  return got;
}
export function giveCur(G, cur, n, lines, label, icon, col) {
  const got = grant(G, cur, n, 'modes');
  if (got > 0) lines?.push({ icon, text: `+${fmtN(got)} ${label}`, col });
  else if (cur.startsWith('candy:')) lines?.push({ icon: 'gem', text: '+2 GEMS (CANDY CAPPED)', col: '#8fd0ff' });
  return got;
}
export const giveGems = (G, n, lines) => giveCur(G, 'gems', n, lines, 'GEMS', 'gem', '#8fd0ff');
export const giveShards = (G, n, lines) => giveCur(G, 'shards', n, lines, 'SHARDS', 'shard', '#d89aff');
export const CANDY_LIST = ['vitality', 'power', 'swift', 'wisdom', 'greed'];
export const giveCandy = (G, lines) => { const k = G.rng.pick(CANDY_LIST); return giveCur(G, 'candy:' + k, 1, lines, `${k.toUpperCase()} CANDY`, 'candy', '#ffb3a3'); };

const fmtN = n => fmt(n); // one number format everywhere (data/balance.js fmt)
export { fmtN };
