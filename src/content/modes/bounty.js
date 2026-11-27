// Bounty Board (old stamp cards, DESIGN §18), Map tab. Three cards (common/rare/legendary) of 10 enemy slots.
// A kill stamps the first matching open slot of ONE card (common first). Fixed vs V52: no duplicate enemies on
// a card, summons/minions/hazards never count, boss slots are only stamped by bosses (and mini-bosses).
// Reroll a slot for gold (boss slot: 1 gem). A claimed card comes back after N cleared rooms.
import { onSim } from '../../data/registry.js';
import { BIOMES } from '../../data/biomes.js';
import { ENEMIES } from '../../data/enemies.js';
import { makeRng } from '../../sim/rng.js';
import { M, priceScale, goldUnit, bestD, giveGold, giveShards, giveGems, giveCur, spend, track } from './common.js';

export const BOUNTY = {
  common: { idx: 0, name: 'COMMON BOUNTY', unlock: pr => true, unlockText: '', wait: 8, bossSlots: [0, 0], reroll: 100, reward: { gold: 25, shards: 20 } },
  rare: { idx: 1, name: 'RARE BOUNTY', unlock: pr => (pr.best?.biome || 1) >= 2, unlockText: 'BEAT THE BIOME 1 BOSS', wait: 20, bossSlots: [1, 1], reroll: 200, reward: { gold: 60, shards: 60, gems: 2 } },
  legendary: { idx: 2, name: 'LEGENDARY BOUNTY', unlock: pr => (pr.best?.biome || 1) >= 4, unlockText: 'BEAT THE BIOME 3 BOSS', wait: 40, bossSlots: [1, 3], reroll: 500, reward: { gold: 150, shards: 150, gems: 5, token: 1, core: 1 } },
};
export const BOUNTY_IDS = Object.keys(BOUNTY);

const okEnemy = id => { const d = ENEMIES[id]; return d && !d.object && !d.hazard && !d.boss && !d.mini && !d.noRandomSpawn; };
function pools(pr, tier) {
  const top = pr.best?.biome || 1, bios = Object.keys(BIOMES).map(Number).filter(b => b >= 1 && b <= top && BIOMES[b]);
  const use = tier === 'common' ? bios.slice(0, 3) : tier === 'rare' ? bios : bios.slice(Math.max(0, bios.length - 4));
  const mobs = [...new Set(use.flatMap(b => BIOMES[b].pool.map(p => p[0])).filter(okEnemy))];
  const bosses = [...new Set(use.flatMap(b => [BIOMES[b].mini, BIOMES[b].boss]).filter(id => ENEMIES[id]))];
  return { mobs, bosses };
}
export function makeCard(pr, tier, rng) {
  const T = BOUNTY[tier], { mobs, bosses } = pools(pr, tier);
  const nb = Math.min(bosses.length, rng.int(...T.bossSlots));
  const pick = (list, used) => { const left = list.filter(id => !used.includes(id)); return left.length ? rng.pick(left) : null; };
  const used = [], slots = [];
  for (let i = 0; i < 10; i++) {
    const boss = i >= 10 - nb, id = pick(boss ? bosses : mobs, used);
    if (!id) continue;
    used.push(id); slots.push({ id, boss, done: false });
  }
  return { tier, slots };
}
export const cardDone = c => c && c.slots.length && c.slots.every(s => s.done);
export const roomsLeft = (pr, tier) => Math.max(0, (M(pr).bounty.wait[tier] || 0) - (pr.stats.rooms || 0));

// keep cards present (called from the view and on room events)
export function refreshBounty(G) {
  const pr = G.profile, b = M(pr).bounty;
  for (const tier of BOUNTY_IDS) {
    if (!BOUNTY[tier].unlock(pr) || b.cards[tier] || roomsLeft(pr, tier) > 0) continue;
    const c = makeCard(pr, tier, G.rng || makeRng(Date.now()));
    if (c.slots.length >= 4) { b.cards[tier] = c; G.emit?.('toast', { icon: 'scroll', text: `NEW ${BOUNTY[tier].name}`, pri: 2 }); }
  }
}

export function stamp(G, e) {
  const pr = G.profile, b = M(pr).bounty, isBoss = !!(e.boss || e.mini);
  for (const tier of BOUNTY_IDS) {
    const c = b.cards[tier];
    if (!c) continue;
    const i = c.slots.findIndex(s => !s.done && s.id === e.id && s.boss === isBoss);
    if (i < 0) continue;
    c.slots[i].done = true;
    const n = c.slots.filter(s => s.done).length;
    G.emit('stamp', { tier, i, id: e.id, n, of: c.slots.length });
    G.emit('toast', { icon: 'scroll', text: cardDone(c) ? `${BOUNTY[tier].name} COMPLETE!` : `BOUNTY ${n}/${c.slots.length}`, pri: cardDone(c) ? 4 : 1 });
    return true; // one card per kill
  }
  return false;
}
onSim((G, ev) => {
  if (ev.type === 'kill' && G.run && !ev.object && !ev.poof && ev.e && !ev.e.minion && !ev.e.noReward && !ev.e.hazard && !ev.e.object) stamp(G, ev.e);
  if (ev.type === 'clear' && G.run) refreshBounty(G);
});

export function claimCard(G, tier) {
  const pr = G.profile, b = M(pr).bounty, c = b.cards[tier], T = BOUNTY[tier];
  if (!cardDone(c)) return null;
  const lines = [], d = bestD(pr), R = T.reward;
  giveGold(G, goldUnit(d) * R.gold, lines);
  giveShards(G, R.shards, lines);
  if (R.gems) giveGems(G, R.gems, lines);
  if (R.token) { const set = BIOMES[pr.best?.biome || 1]?.set || BIOMES[1].set; giveCur(G, 'token:' + set, R.token, lines, 'SET TOKEN', 'token', '#d89aff'); }
  if (R.core) giveCur(G, 'core', R.core, lines, 'UNSTABLE CORE', 'core', '#d89aff');
  b.cards[tier] = null;
  b.wait[tier] = (pr.stats.rooms || 0) + T.wait;
  b.done[tier] = (b.done[tier] || 0) + 1;
  track(pr, 'bounties');
  G.emit('bountyclaim', { tier });
  G.emit('save', {});
  return lines;
}
export const rerollCost = (pr, tier, slot) => (slot.boss ? { gems: 1 } : { gold: Math.round(BOUNTY[tier].reroll * priceScale(pr)) });
export function rerollSlot(G, tier, i) {
  const pr = G.profile, c = M(pr).bounty.cards[tier], s = c?.slots[i];
  if (!s || s.done) return false;
  const { mobs, bosses } = pools(pr, tier);
  const left = (s.boss ? bosses : mobs).filter(id => !c.slots.some(x => x.id === id));
  if (!left.length || !spend(G, rerollCost(pr, tier, s), 'bounty')) return false;
  s.id = G.rng.pick(left);
  G.emit('reroll', { tier, i });
  G.emit('save', {});
  return true;
}
