// Achievements (DESIGN §12, §18): all 27 V52 series ported + sets, parries, rifts, bosses. Each series has stages
// [name, goal, gems]; progress comes from lifetime counters. Claim one stage per tap, or Claim All.
import { ENEMIES } from '../data/enemies.js';
import { SETS } from '../data/sets.js';
import { CHARMS, RARITIES } from '../data/items.js';
import { grant, track } from './state.js';

const tr = k => pr => pr.track?.[k] || 0;
const sv = k => pr => pr.stats?.[k] || 0;
const S = (id, cat, icon, stages, prog, extra = {}) => ({ id, cat, icon, stages, prog, ...extra });
export const isBoss = d => d.boss || d.mini;
export const beastList = () => Object.entries(ENEMIES).filter(([id, d]) => !d.object && !d.minionOnly && !d.hidden && !d.hazard && !/minion/.test(id));
const killedOf = (pr, f) => beastList().filter(([id, d]) => f(d) && (pr.bestiary?.[id] || 0) > 0).length;
const totalOf = f => Math.max(1, beastList().filter(([, d]) => f(d)).length);
const setsDone = pr => Object.keys(SETS).filter(s => ['helm', 'chest', 'gloves', 'boots'].every(sl => pr.seen?.s?.[s + ':' + sl])).length;
const eqItems = pr => Object.values(pr.equip || {}).map(id => id && pr.items.find(i => i.id === id)).filter(Boolean);

export const CATS = ['COMBAT', 'PROGRESS', 'COLLECTION', 'FORGE'];
export const ACH = [
  // ---- combat
  S('kills', 0, 'skull', [['Slayer', 100, 1], ['Exterminator', 500, 3], ['Berserker', 2000, 10]], sv('kills')),
  S('blocks', 0, 'shield', [['Wall', 50, 1], ['Fortress', 300, 3], ['Fort Knox', 1500, 10]], tr('blocks')),
  S('parries', 0, 'star', [['Riposte', 10, 1], ['Swashbuckler', 100, 3], ['Untouchable', 1000, 10]], sv('parries')),
  S('bounty', 0, 'eliteSkull', [['Mercenary', 10, 5, tr('rareKills'), 'rare variants'], ['Bounty Hunter', 10, 10, tr('epicKills'), 'epic variants'], ['Shiny Hunter', 3, 25, tr('shinyKills'), 'shiny legends']], tr('rareKills')),
  S('frenzy', 0, 'flame', [['Woodpecker', 10, 1], ['Jackhammer', 100, 5], ['Driller', 500, 15]], sv('frenzies')),
  S('skills', 0, 'zap', [['Magic Trick', 50, 1], ['Magician', 500, 2], ['Spell Caster', 2000, 5]], tr('skills')),
  S('beasts', 0, 'book', [['Explorer', 10, 1], ['Adventurer', 20, 2], ['Zoologist', -1, 5]], pr => killedOf(pr, d => !isBoss(d)), { total: () => totalOf(d => !isBoss(d)) }),
  S('bossbook', 0, 'skullSmall', [['Survivor', 3, 1], ['Veteran', 10, 2], ['Champion', -1, 10]], pr => killedOf(pr, isBoss), { total: () => totalOf(isBoss) }),
  S('elites', 0, 'eliteSkull', [['Elite Hunter', 10, 1], ['Elite Slayer', 100, 5], ['Nemesis', 500, 10]], tr('elites')),
  // ---- progress
  S('level', 1, 'star', [['Beginner', 10, 1], ['Hero', 25, 5], ['Legend', 50, 15]], pr => pr.level),
  S('gold', 1, 'coin', [['Gold Digger', 10000, 1], ['Tycoon', 250000, 5], ['Rich', 10000000, 10]], tr('goldEarned')),
  S('depth', 1, 'arrow', [['Delver', 12, 2], ['Deep Diver', 48, 5], ['Abyss Walker', 97, 10]], pr => pr.meta?.bestD || 1),
  S('bosses', 1, 'skull', [['Boss Slayer', 1, 2], ['King Breaker', 10, 5], ['Tyrant Bane', 50, 15]], sv('bosses')),
  S('rifts', 1, 'question', [['Crawler', 1, 1], ['Rift Master', 5, 2], ['Rift Legend', 20, 5]], pr => pr.track?.rifts || 0),
  S('stamps', 1, 'scroll', [['Stamped', 1, 1], ['Collector', 5, 3], ['Bounty Board', 20, 10]], tr('bounties')),
  S('sets', 1, 'crown', [['Dressed Up', 1, 3], ['Fashionista', 3, 10], ['Full Wardrobe', 8, 25]], setsDone),
  S('legend', 1, 'crown', [['Living Legend', 1, 10]], pr => { const e = eqItems(pr); return e.some(i => i.slot === 'weapon' && i.r >= 4) && ['helm', 'chest', 'gloves', 'boots'].every(sl => e.some(i => i.slot === sl && i.r >= 4)) ? 1 : 0; }),
  S('core', 1, 'core', [['Core Breaker', 1, 10]], tr('coreKills')),
  // ---- collection
  S('items', 2, 'bag', [['Hoarder', 50, 2], ['Curator', 250, 5], ['Master Collector', 1000, 10]], tr('items')),
  S('gamble', 2, 'ch_gamble', [['Gambler', 10, 1], ['Addicted', 100, 5], ['High Roller', 500, 10]], tr('gambleWins')),
  S('specials', 2, 'goblin', [['Specialist', 1, 1], ['Two of a Kind', 2, 2], ['All Three', 3, 3]], pr => Object.keys(pr.seen?.sp || {}).length),
  S('charms', 2, 'charm', [['Trinket', 1, 1], ['Charmed', 6, 5], ['Charm Book', -1, 10]], pr => Object.keys(pr.seen?.c || {}).length, { total: () => Object.keys(CHARMS).length }),
  S('chests', 2, 'chestSmall', [['Looter', 50, 1], ['Looter II', 250, 5], ['Looter III', 1000, 10]], tr('chests')),
  S('lockbox', 2, 'lockpick', [['Picklock', 1, 1], ['Safecracker', 10, 3], ['Master Thief', 50, 5]], tr('lockboxes')),
  S('merchant', 2, 'bag', [['Window Shopper', 5, 1], ['Regular', 50, 5], ['Best Customer', 100, 10]], pr => Math.max(pr.track?.merchantBuys || 0, pr.track?.merchBuys || 0)),
  S('godly', 2, 'gem', [['Godly Luck', 1, 10]], tr('mythics')),
  S('jackpot', 2, 'star', [['Jackpot!', 1, 3], ['Lucky Streak', 5, 10]], tr('jackpots')),
  // ---- forge
  S('empower', 3, 'hammer', [['Packing a Punch', 1, 1], ['Heavy Hitter', 10, 5], ['NOT ENOUGH POWER', 50, 25]], tr('empowers')),
  S('fullpack', 3, 'hammer', [['Fully Packed', 1, 10]], pr => pr.items.some(i => (i.emp || 0) >= 10) ? 1 : 0),
  S('sacrifice', 3, 'skull', [['Ultimate Sacrifice', 1, 3]], tr('sacrifice10')),
  S('modded', 3, 'star', [['Perfectly Modded', 1, 5]], pr => pr.items.some(i => (i.mods || []).length >= 3) ? 1 : 0),
  S('perms', 3, 'cog', [['Power Hungry', 1, 1], ['Tinkerer', 5, 5], ['Engineer', 15, 10]], tr('perms')),
  S('sorcery', 3, 'zap', [['Enchanter', 1, 1], ['Sorcerer', 10, 5], ['Wizard', 25, 25]], tr('sorcery')),
  S('merges', 3, 'shard', [['Fusion', 1, 1], ['Alchemist', 25, 5], ['Transmuter', 100, 10]], tr('merges')),
  S('ascend', 3, 'arrow', [['Ascended', 1, 2], ['Starborn', 10, 5], ['Godforged', 30, 15]], tr('ascends')),
  S('singular', 3, 'question', [['Singularity', 1, 20]], pr => pr.items.some(i => i.r >= 6) ? 1 : 0, { hidden: true }),
];
export const ACH_BY_ID = Object.fromEntries(ACH.map(a => [a.id, a]));

// stage i of a series: { name, goal, gems, prog }
export function stageOf(a, i, pr) {
  const s = a.stages[i];
  if (!s) return null;
  const goal = s[1] < 0 ? a.total() : s[1];
  const prog = (s[3] || a.prog)(pr);
  return { name: s[0], goal, gems: s[2], prog: Math.min(prog, goal), done: prog >= goal, what: s[4] };
}
export const claimed = (pr, a) => pr.ach?.[a.id] || 0;
export function claimable(pr, a) { const st = stageOf(a, claimed(pr, a), pr); return !!st?.done; }
export const claimableCount = pr => ACH.reduce((n, a) => n + (claimable(pr, a) ? 1 : 0), 0);

export function claim(G, id) {
  const pr = G.profile, a = ACH_BY_ID[id];
  if (!a || !claimable(pr, a)) return 0;
  const st = stageOf(a, claimed(pr, a), pr);
  pr.ach[a.id] = claimed(pr, a) + 1;
  grant(G, 'gems', st.gems, 'achievement');
  // milestone extras: last stage of a series also gives a key chest; every 5th claim a candy
  if (pr.ach[a.id] === a.stages.length) grant(G, 'keychest', 1, 'achievement', true);
  const total = track(pr, 'achClaims');
  if (total % 5 === 0) grant(G, 'candy:' + ['vitality', 'power', 'swift', 'wisdom', 'greed'][Math.floor(total / 5) % 5], 1, 'achievement', true);
  G.emit?.('meta', { what: 'claim', id, gems: st.gems });
  G.emit?.('save', {});
  return st.gems;
}
export function claimAll(G) { let g = 0, n = 0, k; while ((k = ACH.find(a => claimable(G.profile, a)))) { g += claim(G, k.id); n++; } return { gems: g, n }; }

// Bestiary: biome of each enemy (from the biome pools) for depth markers; tips from the enemy def.
export { RARITIES };
