// Workshop (DESIGN §12 + §18): permanent upgrades bought with gold + shards. Tier I of each family is gated by a
// tutorial moment (progress bar). Stat effects apply in effects.js through eff(s, tier); behaviours read wt().
import { spend, canSpend, track } from './state.js';

const T = (gold, shards, desc) => ({ gold, shards, desc });
const tr = k => pr => pr.track?.[k] || 0;
const st = k => pr => pr.stats?.[k] || 0;

// group colours: weapon R, shield B, resources G, encounters V, rifts T, merchant O
export const WORKSHOP = [
  { id: 'dualwield', name: 'Dual Wield', group: 'R', icon: 'swords', tiers: [T(8000, 150, 'Off-hand slot: a 2nd weapon')],
    gate: { text: 'Defeat a biome boss', need: 1, prog: st('bosses') } },
  { id: 'echo', name: 'Echo Strike', group: 'R', icon: 'bolt', tiers: [T(3000, 40, '10% double strike'), T(25000, 150, '20% double strike'), T(200000, 600, '30% double strike')],
    gate: { text: 'Land 2,000 weapon hits', need: 2000, prog: tr('hits') }, eff: (s, t) => { s.echo += 0.1 * t; } },
  { id: 'handling', name: 'Weapon Handling', group: 'R', icon: 'sword', tiers: [T(5000, 60, '-6% weapon cooldown'), T(60000, 300, '-12% weapon cooldown')],
    gate: { text: 'Find 30 weapons', need: 30, prog: tr('weapons') }, eff: (s, t) => { s.wcd += 0.06 * t; } },
  { id: 'resilience', name: 'Resilience', group: 'B', icon: 'shield', tiers: [T(1500, 25, '+1 block charge'), T(30000, 200, '+2 block charges')],
    gate: { text: 'Block 50 attacks', need: 50, prog: tr('blocks') }, eff: (s, t) => { s.charges += t; } },
  { id: 'fasthands', name: 'Fast Hands', group: 'B', icon: 'clock', tiers: [T(12000, 120, 'Charges refill 50% faster')],
    gate: { text: 'Parry 25 attacks', need: 25, prog: st('parries') }, req: 'resilience', eff: (s, t) => { s.rechargeRate = (s.rechargeRate || 0) + 0.5 * t; } },
  { id: 'kparry', name: 'Kinetic Parry', group: 'B', icon: 'star', tiers: [T(4000, 50, 'Parry: 150% D shockwave'), T(40000, 250, 'Parry: 300% D shockwave'), T(300000, 800, 'Parry: 600% D shockwave')],
    gate: { text: 'Parry 10 attacks', need: 10, prog: st('parries') } },
  { id: 'koverload', name: 'Kinetic Overload', group: 'B', icon: 'bolt', tiers: [T(6000, 80, 'Last charge: 200% D blast'), T(60000, 300, 'Last charge: 400% D, stun'), T(400000, 900, 'Last charge: 800% D, stun')],
    gate: { text: 'Block 200 attacks', need: 200, prog: tr('blocks') } },
  { id: 'nano', name: 'Nano Plating', group: 'B', icon: 'chest', tiers: [T(10000, 100, '-10% dmg with no charges'), T(120000, 400, '-25% dmg with no charges')],
    gate: { text: 'Find 50 armor pieces', need: 50, prog: tr('armor') } },
  { id: 'titanium', name: 'Titanium Shield', group: 'B', icon: 'shield', tiers: [T(50000, 300, 'Bosses never break it')],
    gate: { text: 'Get your shield broken by bosses 10x', need: 10, prog: tr('shieldBreaks') } },
  { id: 'lucky', name: 'Lucky Streak', group: 'G', icon: 'coin', tiers: [T(2000, 30, '+50% gold'), T(40000, 200, '+100% gold'), T(500000, 1000, '+200% gold')],
    gate: { text: 'Earn 25,000 gold', need: 25000, prog: tr('goldEarned') }, eff: (s, t) => { s.goldPct += [0, 0.5, 1, 2][t]; } },
  { id: 'nose', name: 'Treasure Nose', group: 'G', icon: 'chestSmall', tiers: [T(3000, 40, '+10% drop rarity'), T(30000, 200, '+20% drop rarity'), T(250000, 700, '+30% rarity, a 3rd door')],
    gate: { text: 'Open 20 chests', need: 20, prog: tr('chests') }, eff: (s, t) => { s.luck += 0.1 * t; if (t >= 3) s.doors3 = 1; } },
  { id: 'prospector', name: 'Gem Prospector', group: 'G', icon: 'gem', tiers: [T(25000, 250, 'Kills: 0.4% gem drop')],
    gate: { text: 'Collect 100 gems', need: 100, prog: tr('gemsEarned') } },
  { id: 'transmute', name: 'Transmutation', group: 'G', icon: 'shard', tiers: [T(8000, 80, 'Altar x1.5, cap 32%'), T(80000, 300, 'Altar x2, cap 40%'), T(600000, 1000, 'Altar x3, cap 50%')],
    gate: { text: 'Sacrifice 10 items', need: 10, prog: tr('sacrificed') } },
  { id: 'secret', name: 'Secret Finder', group: 'V', icon: 'question', tiers: [T(5000, 50, 'Secrets: 2.5% a room'), T(50000, 250, 'Secrets: 3.5% a room'), T(300000, 800, 'Secrets: 5% a room')],
    gate: { text: 'Meet 3 special encounters', need: 3, prog: tr('specials') }, eff: (s, t) => { s.secretChance = [0.015, 0.025, 0.035, 0.05][t]; } },
  { id: 'slowmo', name: 'Slow-Mo', group: 'V', icon: 'clock', tiers: [T(4000, 40, '+3 s event timers'), T(40000, 200, '+6 s event timers'), T(250000, 600, '+9 s event timers')],
    gate: { text: 'Tap golden goblins 150x', need: 150, prog: tr('goblinTaps') }, eff: (s, t) => { s.slowmo = 3 * t; } },
  { id: 'shiny', name: 'Shiny Hunter', group: 'V', icon: 'star', tiers: [T(20000, 200, 'Shiny: every 1,000 kills'), T(200000, 600, 'Shiny: every 500 kills')],
    gate: { text: 'Defeat 25 elites', need: 25, prog: tr('elites') } },
  { id: 'charm2', name: 'Second Charm', group: 'G', icon: 'charm', tiers: [T(15000, 200, 'A 2nd charm slot')],
    gate: { text: 'Find 6 different charms', need: 6, prog: pr => Object.keys(pr.seen?.c || {}).length } },
  { id: 'merch', name: 'Merch Fan', group: 'O', icon: 'bag', tiers: [T(10000, 100, '+1 merchant slot'), T(80000, 300, '+2 merchant slots'), T(500000, 900, '+3 merchant slots')],
    gate: { text: 'Meet the merchant 3 times', need: 3, prog: tr('merchants') }, eff: (s, t) => { s.merchSlots = t; } },
  { id: 'cartographer', name: 'Cartographer', group: 'T', icon: 'scroll', tiers: [T(60000, 400, 'Rift keys x2, 25% kept')],
    gate: { text: 'Clear 3 rifts', need: 3, prog: tr('rifts') }, eff: (s, t) => { s.cartographer = t; } },
  { id: 'scroll', name: 'Ancient Scroll', group: 'T', icon: 'book', tiers: [T(100000, 500, '+1 heat slot, +20% loot'), T(400000, 1000, '+2 heat slots, +40% loot'), T(1500000, 2500, '+3 heat slots, +60% loot')],
    gate: { text: 'Clear 10 rifts', need: 10, prog: tr('rifts') }, eff: (s, t) => { s.ancientScroll = t; } },
];
export const WS_BY_ID = Object.fromEntries(WORKSHOP.map(w => [w.id, w]));
export const GROUP_NAME = { R: 'WEAPON', B: 'SHIELD', G: 'RESOURCES', V: 'ENCOUNTERS', T: 'RIFTS', O: 'MERCHANT' };

export const wt = (pr, id) => pr.workshop?.[id] || 0;

// state of a family card: 'max' | 'locked' (gate) | 'req' | 'ready'
export function wsState(pr, w) {
  const t = wt(pr, w.id);
  if (t >= w.tiers.length) return { state: 'max', t };
  if (t === 0 && w.req && !wt(pr, w.req)) return { state: 'req', t };
  const prog = w.gate.prog(pr);
  if (t === 0 && prog < w.gate.need) return { state: 'locked', t, prog };
  const c = w.tiers[t];
  return { state: 'ready', t, cost: { gold: c.gold, shards: c.shards }, afford: canSpend(pr, { gold: c.gold, shards: c.shards }) };
}

export function buyWorkshop(G, id) {
  const pr = G.profile, w = WS_BY_ID[id];
  const s = wsState(pr, w);
  if (s.state !== 'ready' || !spend(G, s.cost, 'workshop')) return false;
  pr.workshop[id] = s.t + 1;
  track(pr, 'perms');
  G.recalc?.();
  G.emit?.('meta', { what: 'workshop', id, tier: s.t + 1 });
  G.emit?.('save', {});
  return true;
}
