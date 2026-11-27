// Meta profile fields (registered through the save schema) and the currency helpers every meta system uses.
// Other packs (merchant, rifts, events) can grant through grant()/spend() so the economy log sees everything.
import { registerProfileField, registerMigration } from '../data/registry.js';
import { KEY_TIERS, CANDIES, CANDY_CAP } from './data.js';

registerProfileField('keyring', () => ({ wood: 0, iron: 0, gold: 0, mythic: 0 }));
// stock: Key Chests (level-ups), lockpicks, Unstable Cores (conduit), stored gamble chests, Singularity Cores
registerProfileField('stock', () => ({ keychest: 0, lockpick: 0, core: 0, gamble: 0, sing: 0 }));
registerProfileField('candy', () => ({ vitality: 0, power: 0, swift: 0, wisdom: 0, greed: 0 }));
registerProfileField('sacrifice', () => ({ dmg: 0, hp: 0 }));
registerProfileField('workshop', () => ({}));
registerProfileField('ach', () => ({}));                  // series id → stages claimed
registerProfileField('bestiary', () => ({}));             // enemy id → kills
registerProfileField('seen', () => ({ w: {}, m: {}, c: {}, s: {}, sk: {}, sp: {}, ch: {}, pages: {} }));
registerProfileField('track', () => ({}));                // lifetime counters (achievements, gates, economy)
registerProfileField('meta', () => ({ bestD: 1, tabsSeen: { fight: 1, gear: 1 }, forgeGift: 0, autoSalv: -1, shinyKills: 0, econ: {} }));

// v2: dual wield + second charm slot keys for old saves
registerMigration(2, p => { p.equip ||= {}; if (!('offhand' in p.equip)) p.equip.offhand = null; if (!('charm2' in p.equip)) p.equip.charm2 = null; });

export const track = (pr, k, n = 1) => { const t = pr.track ||= {}; t[k] = (t[k] || 0) + n; return t[k]; };
export const trackMax = (pr, k, n) => { const t = pr.track ||= {}; if (n > (t[k] || 0)) t[k] = n; };

// economy log: profile.meta.econ[cur][src] = { in, out } (lifetime). Cheap, only sums.
function log(pr, cur, src, n) {
  const e = ((pr.meta ||= {}).econ ||= {});
  const c = (e[cur] ||= {});
  const s = (c[src] ||= [0, 0]);
  if (n >= 0) s[0] += n; else s[1] -= n;
}

// Read/write any currency by name: gold gems shards · key:<tier> · lockpick core keychest gamble sing · token:<set> · candy:<type>
export function amount(pr, cur) {
  if (cur === 'gold' || cur === 'gems' || cur === 'shards') return pr[cur] || 0;
  const [a, b] = cur.split(':');
  if (a === 'key') return pr.keyring?.[b] || 0;
  if (a === 'token') return pr.tokens?.[b] || 0;
  if (a === 'candy') return pr.candy?.[b] || 0;
  return pr.stock?.[a] || 0;
}
function add(pr, cur, n) {
  if (cur === 'gold' || cur === 'gems' || cur === 'shards') { pr[cur] = (pr[cur] || 0) + n; return; }
  const [a, b] = cur.split(':');
  if (a === 'key') { pr.keyring[b] = (pr.keyring[b] || 0) + n; return; }
  if (a === 'token') { pr.tokens[b] = (pr.tokens[b] || 0) + n; return; }
  if (a === 'candy') { pr.candy[b] = Math.min(CANDY_CAP, (pr.candy[b] || 0) + n); return; }
  pr.stock[a] = (pr.stock[a] || 0) + n;
}

// grant(G, 'gems', 3, 'achievement') — G may be a Game or { profile } (tests). Emits 'meta' events for the view.
export function grant(G, cur, n, src = 'other', quiet = false) {
  const pr = G.profile;
  if (!(n > 0)) return 0;
  if (cur.startsWith('candy:')) {
    const k = cur.slice(6), before = pr.candy[k] || 0;
    if (before >= CANDY_CAP) { add(pr, 'gems', 2); log(pr, 'gems', src, 2); return 0; } // capped: pays gems instead
    n = Math.min(n, CANDY_CAP - before);
  }
  add(pr, cur, n);
  log(pr, cur.split(':')[0], src, n);
  if (cur === 'gems') track(pr, 'gemsEarned', n);
  if (cur === 'lockpick') pr.seen.ch.lockpick = 1;
  if (cur === 'core') pr.seen.ch.conduit = 1;
  if (cur === 'keychest') pr.seen.ch.key = 1;
  if (!quiet) G.emit?.('meta', { what: 'grant', cur, n, src });
  return n;
}
export function canSpend(pr, cost) { return Object.entries(cost).every(([c, n]) => !(n > 0) || amount(pr, c) >= n); }
export function spend(G, cost, src = 'other') {
  const pr = G.profile;
  if (!canSpend(pr, cost)) return false;
  for (const [c, n] of Object.entries(cost)) if (n > 0) { add(pr, c, -n); log(pr, c.split(':')[0], src, -n); }
  return true;
}

// The core sim still awards generic `keys` (boss drops): convert them into tiered keys on the fly.
export function normKeys(pr) {
  if (pr.keys > 0) {
    const b = pr.best?.biome || 1, tier = KEY_TIERS[Math.min(3, Math.floor((b - 1) / 3) + 1)] || 'iron';
    pr.keyring[tier] = (pr.keyring[tier] || 0) + pr.keys;
    pr.keys = 0;
  }
}
export const candyBonus = (pr, k) => Math.min(CANDY_CAP, pr.candy?.[k] || 0) * 0.01;
export const CANDY_IDS = Object.keys(CANDIES);
