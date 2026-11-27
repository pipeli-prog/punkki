// Meta-system data (DESIGN §5–7, §9, §12, §14, §18): weapon skins, extra mods/charms, chests, keys, forge costs,
// workshop, candies, sacrifice, tab unlocks and the economy table (every faucet and sink). Values only.
import { SCALE } from '../data/balance.js';

// ---------- economy helpers ----------
// Gold scales with depth like kill gold (1.09^(d−1)); shards scale linearly with item level.
export const goldScale = d => 1.09 ** (Math.max(1, d) - 1);
export const bestD = pr => Math.max(1, SCALE.roomIndex(pr.best?.biome || 1, 1), pr.meta?.bestD || 0); // deepest biome/Abyss room reached (rifts excluded)

// ---------- weapon names per rarity (V52 classes as skins of the 8 types) ----------
export const WEAPON_SKINS = {
  dagger: ['Shiv', 'Dagger', 'Stiletto', 'Kris', 'Fang', 'Nightfang', 'Void Shard'],
  sword: ['Rusty Sword', 'Sword', 'Sabre', 'Claymore', 'Greatsword', 'Runeblade', 'Starblade'],
  spear: ['Pointy Stick', 'Spear', 'Halberd', 'Glaive', 'War Lance', 'Dragon Lance', 'Star Pike'],
  axe: ['Hatchet', 'Axe', 'Scythe', 'Battleaxe', 'Headsman', 'Worldsplitter', 'Event Edge'],
  hammer: ['Rock', 'Mace', 'Flail', 'Warhammer', 'Maul', 'Titan Maul', 'Neutron Maul'],
  bow: ['Slingshot', 'Bow', 'Longbow', 'Recurve', 'Galebow', 'Stormbow', 'Comet Bow'],
  knuckles: ['Wraps', 'Knuckles', 'Spiked Knucks', 'Cestus', 'Lion Paws', 'Dragon Fists', 'Quasar Fists'],
  staff: ['Stick', 'Staff', 'Rod', 'Scepter', 'Archstaff', 'Starstaff', 'Cosmic Rod'],
};

// ---------- extra mods (tier I–V values; caps in MOD_CAPS) ----------
// stat: an existing stats.js pool, or a meta key ('m_*') that src/meta/effects.js sums and applies itself.
const p = (v, d = 0) => (v * 100).toFixed(d).replace(/\.0+$/, '') + '%';
export const EXTRA_MODS = {
  // weapon
  pierce: { kind: 'weapon', name: 'Pierce', stat: 'm_pierce', v: [0.15, 0.22, 0.3, 0.4, 0.5], w: 7, desc: v => `+${p(v)} vs armored, shielded`, icon: 'spear' },
  duelist: { kind: 'weapon', name: 'Duelist', stat: 'm_duelist', v: [0.12, 0.18, 0.25, 0.32, 0.4], w: 5, desc: v => `+${p(v)} vs a lone foe`, icon: 'swords' },
  swift: { kind: 'weapon', name: 'Swiftness', stat: 'adrenal', v: [0.15, 0.22, 0.3, 0.4, 0.5], w: 5, desc: v => `+${p(v)} speed after a kill`, icon: 'wing' },
  siphon: { kind: 'weapon', name: 'Siphon', stat: 'm_siphon', v: [0.08, 0.12, 0.16, 0.2, 0.25], w: 4, desc: v => `Hits: skill CD -${v.toFixed(2)} s`, icon: 'clock' },
  doubletap: { kind: 'weapon', name: 'Double Tap', stat: 'echo', v: [0.04, 0.06, 0.08, 0.1, 0.12], w: 4, desc: v => `${p(v)} chance to strike twice`, icon: 'swords' },
  scholar: { kind: 'weapon', name: 'Scholar', stat: 'xpPct', v: [0.08, 0.12, 0.16, 0.2, 0.25], w: 5, desc: v => `+${p(v)} XP`, icon: 'book' },
  explosive: { kind: 'weapon', name: 'Explosive', stat: 'm_explode', v: [0.08, 0.12, 0.16, 0.2, 0.25], w: 3, desc: v => `Kills blast ${p(v)} max HP`, icon: 'flame' },
  cleave: { kind: 'weapon', name: 'Cleave', stat: 'm_cleave', v: [0.1, 0.15, 0.2, 0.25, 0.3], w: 3, desc: v => `Hits splash ${p(v)} to all`, icon: 'axe' },
  blind: { kind: 'weapon', name: 'Blind', stat: 'm_blind', v: [0.05, 0.07, 0.09, 0.11, 0.14], w: 8, desc: v => `${p(v)} blind: foe misses`, icon: 'question' },
  maim: { kind: 'weapon', name: 'Maim', stat: 'm_maim', v: [0.08, 0.11, 0.14, 0.18, 0.22], w: 7, desc: v => `${p(v)} maim: foe hits -30%`, icon: 'drop' },
  // armor
  sustain: { kind: 'armor', name: 'Sustain', stat: 'roomHeal', v: [0.03, 0.04, 0.05, 0.07, 0.09], w: 6, desc: v => `+${p(v)} room-clear heal`, icon: 'heart' },
  warding: { kind: 'armor', name: 'Warding', stat: 'm_ward', v: [0.3, 0.4, 0.5, 0.6, 0.75], w: 4, desc: v => `${p(v)}: +1 charge a room`, icon: 'shield' },
  haste: { kind: 'armor', name: 'Haste', stat: 'scd', v: [0.03, 0.045, 0.06, 0.08, 0.1], w: 6, desc: v => `-${p(v, 1)} skill cooldowns`, icon: 'clock' },
  berserk: { kind: 'armor', name: 'Berserk', stat: 'm_berserk', v: [0.1, 0.15, 0.2, 0.25, 0.32], w: 5, desc: v => `+${p(v)} dmg below 40% HP`, icon: 'flame' },
  focus: { kind: 'armor', name: 'Focus', stat: 'm_focus', v: [0.3, 0.45, 0.6, 0.8, 1], w: 5, desc: v => `Hit taken: skill CD -${v.toFixed(1)} s`, icon: 'star' },
  adrenaline: { kind: 'armor', name: 'Adrenaline', stat: 'killHeal', v: [0.005, 0.0075, 0.01, 0.0125, 0.015], w: 5, desc: v => `Heal ${p(v, 1)} per kill`, icon: 'heart' },
  vigor: { kind: 'armor', name: 'Vigor', stat: 'm_vigor', v: [0.04, 0.06, 0.08, 0.1, 0.12], w: 5, desc: v => `Heal ${p(v)} at room start`, icon: 'heart' },
  ironclad: { kind: 'armor', name: 'Ironclad', stat: 'm_ironclad', v: [0.45, 0.4, 0.35, 0.3, 0.25], w: 3, desc: v => `Max ${p(v)} HP per hit`, icon: 'shield' },
  deflection: { kind: 'armor', name: 'Deflection', stat: 'm_deflect', v: [0.03, 0.04, 0.05, 0.065, 0.08], w: 4, desc: v => `${p(v, 1)} deflect a hit`, icon: 'shield' },
  luck: { kind: 'armor', name: 'Luck', stat: 'luck', v: [0.04, 0.06, 0.08, 0.1, 0.12], w: 4, desc: v => `+${p(v)} luck, gamble floor`, icon: 'star' },
  resilience: { kind: 'armor', name: 'Resilience', stat: 'm_resil', v: [0.2, 0.28, 0.36, 0.44, 0.5], w: 5, desc: v => `-${p(v)} heavy + poison dmg`, icon: 'shield' },
  intimidate: { kind: 'armor', name: 'Intimidate', stat: 'm_intim', v: [0.02, 0.03, 0.04, 0.05, 0.06], w: 3, desc: v => `Foes spawn with -${p(v)} HP`, icon: 'skull' },
};
// Hard caps for pooled mod/charm/meta stats (sum of all sources).
export const CAPS = {
  m_pierce: 1, m_duelist: 0.8, m_siphon: 0.5, m_explode: 0.4, m_cleave: 0.5, m_blind: 0.25, m_maim: 0.4, m_ward: 1,
  m_berserk: 0.6, m_focus: 2, m_vigor: 0.25, m_ironclad: 0.2, m_deflect: 0.2, m_resil: 0.6, m_intim: 0.15,
  echo: 0.6, adrenal: 1, killHeal: 0.04, allCd: 0.3, discount: 0.4, luck: 1.5, killCoin: 3,
};

// ---------- extra charms (V52 artifacts → 12 charms) ----------
export const EXTRA_CHARMS = {
  idol: { name: 'Golden Idol', stat: 'discount', v: [0.05, 0.08, 0.12, 0.16, 0.22, 0.3, 0.4], desc: v => `-${p(v)} shop prices` },
  magnet: { name: 'Magnet', stat: 'killCoin', v: [0.3, 0.45, 0.6, 0.8, 1, 1.3, 1.6], desc: v => `Kills drop +${p(v)} coins` },
};
export const CHARM_ICONS = {
  whetstone: 'c_whet', tome: 'book', oldcoin: 'coin', chronos: 'clock', vamp: 'c_tooth', phoenix: 'c_feather',
  giant: 'c_finger', obsidian: 'c_obsidian', clover: 'c_clover', hourglass: 'c_hourglass', idol: 'c_idol', magnet: 'c_magnet',
};

// ---------- skills: unlock level + rarity of skill items (tier T = rarity index) ----------
export const SKILL_UNLOCK = {
  mend: 1, zap: 2, smash: 3, barrier: 4, ignite: 6, freeze: 8, critical: 10, poison: 12, drain: 14, whirl: 16,
  gamble: 18, meteor: 22, haste: 25, vampire: 28, midas: 30, aura: 33, execute: 36, refresh: 40,
};

// ---------- chests (Shop) ----------
// odds: rarity weights common…mythical. price: gold × goldScale(best d), or gems (fixed). key: key tier that opens it.
export const CHESTS = {
  gamble: { name: 'Gamble', icon: 'ch_gamble', price: 20, odds: [20, 8.75, 1, 0.25, 0, 0], nothing: 50, gold: 20, info: '50% NOTHING. LUCK MODS PAY A FLOOR.' },
  cardboard: { name: 'Cardboard', icon: 'ch_card', price: 50, odds: [85, 12.5, 2.5, 0, 0, 0] },
  wood: { name: 'Wood', icon: 'ch_wood', price: 220, key: 'wood', odds: [60, 30, 8, 2, 0, 0] },
  iron: { name: 'Iron', icon: 'ch_iron', price: 600, key: 'iron', odds: [30, 45, 18, 6.5, 0.5, 0] },
  gold: { name: 'Gold', icon: 'ch_gold', price: 1800, key: 'gold', odds: [0, 35, 45, 15, 4.5, 0.5] },
  mythic: { name: 'Mythic', icon: 'ch_mythic', gems: 25, key: 'mythic', odds: [0, 0, 40, 40, 15, 5] },
  set: { name: 'Set', icon: 'ch_set', gems: 15, info: 'PICK A SET: A MISSING PIECE OR 2 TOKENS.' },
};
export const CHEST_ORDER = ['gamble', 'cardboard', 'wood', 'iron', 'gold', 'mythic', 'set'];
export const ITEM_SPLIT = { skill: 0.15, charm: 0.08, weapon: 0.39 }; // rest = armor
export const JACKPOT = { chance: 0.01, mult: 3 };
export const KEY_TIERS = ['wood', 'iron', 'gold', 'mythic'];
// Key Chest (from level-ups): keys or stored gamble chests.
export const KEY_CHEST = [
  { w: 40, give: { key: 'wood', n: 1 } }, { w: 20, give: { key: 'iron', n: 1 } }, { w: 10, give: { key: 'gold', n: 1 } },
  { w: 1, give: { key: 'mythic', n: 1 } }, { w: 17, give: { gamble: 5 } }, { w: 8, give: { gamble: 10 } }, { w: 4, give: { gamble: 20 } },
];
// Lockpick Box reward tables by grid size (gold ×N = N × gold unit at best d).
export const LOCKPICK = {
  2: [{ w: 40, gold: 5 }, { w: 30, item: 0 }, { w: 19, item: 1 }, { w: 10, gems: 1 }, { w: 1, shards: 25 }],
  3: [{ w: 40, gold: 10 }, { w: 30, item: 2 }, { w: 14, item: 3 }, { w: 14, gems: 3 }, { w: 2, shards: 60 }],
  4: [{ w: 34, gold: 20 }, { w: 30, item: 3 }, { w: 15, item: 4 }, { w: 15, gems: 5 }, { w: 3, shards: 120 }, { w: 2, shards: 250 }, { w: 1, core: 1 }],
};
export const LOCKPICK_SIZES = [{ size: 2, w: 50, time: 3 }, { size: 3, w: 35, time: 6 }, { size: 4, w: 15, time: 12 }];
// Conduit Chest: tier = min(5, floor(perfects / 2)) → one item of that rarity.
export const CONDUIT = { rounds: 12, perTier: 2 };

// ---------- forge ----------
export const FORGE = {
  upgradeOver: 5,                                       // max item level = best d + 5
  upgradeGold: (L, r) => Math.round(14 * goldScale(L) * (1 + 0.3 * r)),
  empowerMax: 10, empowerPct: 0.10,
  empowerGold: (L, r, k) => Math.round(40 * goldScale(L) * (1 + k) ** 1.4 * (1 + 0.2 * r)),
  empowerShards: (r, k) => Math.round(5 * (1 + k) ** 1.2 * (1 + r)),
  ascendShards: r => [20, 60, 180, 500, 1400, 3500][r] ?? 0,
  // the anvil grows with you: the highest rarity Merge/Ascend can make, by your furthest biome (drops are never capped)
  rarityCap: biome => (biome >= 7 ? 5 : biome >= 4 ? 4 : 3),
  capText: biome => (biome >= 7 ? '' : biome >= 4 ? 'REACH BIOME 7 TO FORGE MYTHICAL' : 'REACH BIOME 4 TO FORGE LEGENDARY'),
  socketGems: [1, 3, 5, 8],                             // by slot index
  reforgeGems: [1, 2, 3, 4],
  mergeN: 3,
  setCraft: 3,                                          // tokens per piece
  setTokenChest: 2,
};
// Sacrifice (old Mending): items → permanent base damage % / base HP % pools.
export const SACRIFICE = {
  max: 10,                                              // items per offering
  gain: r => 0.0015 * (r + 1) ** 2,                     // per item, × Transmutation mult
  cap: [0.25, 0.32, 0.4, 0.5],                          // pool cap by Transmutation tier 0–III
  mult: [1, 1.5, 2, 3],
  gold: d => Math.round(60 * goldScale(d)),
};

// ---------- candies: +1% each, permanent, cap 25 per type ----------
export const CANDIES = {
  vitality: { name: 'Vitality', stat: 'hpPct', icon: 'heart', col: 'R', desc: '+1% max HP' },
  power: { name: 'Power', stat: 'baseDmgPct', icon: 'sword', col: 'O', desc: '+1% base damage' },
  swift: { name: 'Swift', stat: 'allCd', icon: 'clock', col: 'B', desc: '-1% cooldowns' },
  wisdom: { name: 'Wisdom', stat: 'xpPct', icon: 'book', col: 'V', desc: '+1% XP' },
  greed: { name: 'Greed', stat: 'goldPct', icon: 'coin', col: 'G', desc: '+1% gold' },
};
export const CANDY_CAP = 25, CANDY_STEP = 0.01;

// ---------- tab unlocks (DESIGN §4) ----------
export const TAB_UNLOCK = {
  shop: { level: 2, text: 'SHOP UNLOCKS AT LEVEL 2' },
  forge: { level: 4, text: 'FORGE UNLOCKS AT LEVEL 4' },
};
export const CORE_INFUSE = d => Math.round(400 + 15 * d); // shards → 1 Unstable Core (Shop, Conduit card): the late shard sink
export const FORGE_FIRST_SHARDS = 60;                  // first Forge visit gift

// ---------- economy table (DESIGN §14): every faucet and sink, so the simulator can track it ----------
// src: where it comes from (faucet) or goes (sink). per: what the amount is per. Formula comments are the live code.
export const ECONOMY = {
  faucets: [
    { cur: 'gold', src: 'kill', amt: 'enemyGold(d) × type mult (elite 4, mini 20, boss 50) × (1+gold%)' },
    { cur: 'gold', src: 'treasure', amt: 'enemyGold(d) × 14' },
    { cur: 'gold', src: 'goblin', amt: 'linear in d per tap' },
    { cur: 'gold', src: 'chest', amt: 'gamble 20% gold, lockpick gold ×N' },
    { cur: 'gold', src: 'achievement', amt: 'none (gems)' },
    { cur: 'shards', src: 'salvage', amt: '(1 + L/4)(1 + r)^2' },
    { cur: 'shards', src: 'boss', amt: '20 + 4·d per boss, 8 + 2·d per mini' },
    { cur: 'shards', src: 'lockpick', amt: '25 / 60 / 120 / 250' },
    { cur: 'gems', src: 'boss', amt: '5 per boss, 2 per mini' },
    { cur: 'gems', src: 'achievement', amt: '1–25 per stage' },
    { cur: 'gems', src: 'prospector', amt: '0.4% per kill (Workshop)' },
    { cur: 'gems', src: 'jackpot', amt: '3 per jackpot chest' },
    { cur: 'keys', src: 'level', amt: '1 Key Chest per level-up' },
    { cur: 'keys', src: 'boss', amt: '1 key per boss (tier by biome)' },
    { cur: 'tokens', src: 'elite/boss/treasure/set chest', amt: '1 (set chest 2)' },
    { cur: 'lockpicks', src: 'treasure room', amt: '25% per treasure chest' },
    { cur: 'cores', src: 'boss', amt: '20% per boss from biome 2; 4×4 lockpick 1%' },
    { cur: 'candy', src: 'achievement/shiny/rift/merchant', amt: '1 random' },
  ],
  sinks: [
    { cur: 'gold', src: 'forge.upgrade', amt: 'FORGE.upgradeGold(L, r)' },
    { cur: 'gold', src: 'forge.empower', amt: 'FORGE.empowerGold(L, r, k)' },
    { cur: 'gold', src: 'sacrifice', amt: 'SACRIFICE.gold(d)' },
    { cur: 'gold', src: 'workshop', amt: 'WORKSHOP tier cost' },
    { cur: 'gold', src: 'shop', amt: 'CHESTS price × goldScale(best d) × (1 − idol)' },
    { cur: 'shards', src: 'forge.empower/ascend', amt: 'FORGE.empowerShards / ascendShards' },
    { cur: 'shards', src: 'workshop', amt: 'WORKSHOP tier cost' },
    { cur: 'gems', src: 'forge.socket/reforge', amt: 'FORGE.socketGems / reforgeGems' },
    { cur: 'gems', src: 'shop.mythic/set', amt: '25 / 15' },
    { cur: 'gems', src: 'boon reroll', amt: '1' },
    { cur: 'tokens', src: 'set craft', amt: '3 per piece' },
    { cur: 'keys', src: 'chests', amt: '1 per chest of its tier' },
  ],
};
