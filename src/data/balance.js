// Core balance numbers and scaling formulas (DESIGN §2, §3, §4). Every tunable number lives in src/data.

// Depth pressure (tuned with tools/sim.mjs, see tools/sim-report.txt): on top of the item-level curve, enemies
// get extra HP/attack per biome, so each boss asks for gear rarity, Empower, levels, sets and Workshop power, not just
// item level. PRESSURE.at[b] = the multiplier at the end of biome b (b = 0 → room 1), smoothly (log-)interpolated
// per room; attack uses it ^atk. Beyond biome 8 (the Abyss) it keeps rising by `abyss` per room: a long, capped climb.
export const PRESSURE = {
  at: [1, 1.9, 5.8, 18, 29, 130, 150, 275, 560],
  atk: 0.75,
  abyss: 1.015,
  xp: 1.033,
};
export function pressure(d) {
  const at = PRESSURE.at, n = at.length - 1, x = Math.max(0, d - 1) / 12;
  if (x >= n) return at[n] * PRESSURE.abyss ** ((x - n) * 12);
  const i = Math.floor(x), k = x - i;
  return at[i] * (at[i + 1] / at[i]) ** k;
}
// What a typical player wears at room index d (read off tools/sim.mjs): level, gear rarity, weapon Empower (armor ~half).
// Used by the demo scenes and the content tests' "par gear", so their time targets include the meta progression.
export const PAR = d => ({
  level: Math.min(60, Math.round(3 + d * 0.58)),
  r: d < 10 ? 1 : d < 30 ? 2 : d < 50 ? 3 : d < 80 ? 4 : 5,
  emp: Math.max(0, Math.min(10, Math.round((d - 20) / 7))),
});
// The permanent extras that typical player also has by then (candies, Sacrifice pools): applied to a profile.
export function applyParMeta(p, d) {
  if (p.candy) for (const k of ['power', 'vitality', 'swift']) p.candy[k] = Math.max(p.candy[k] || 0, Math.min(25, Math.round(d / 5)));
  if (p.sacrifice) { p.sacrifice.dmg = Math.max(p.sacrifice.dmg || 0, Math.min(0.32, d / 260)); p.sacrifice.hp = Math.max(p.sacrifice.hp || 0, Math.min(0.32, d / 260)); }
  return p;
}
export const SCALE = {
  enemyHp: d => 24 * 1.115 ** (d - 1) * pressure(d),
  enemyAtk: d => 5 * 1.10 ** (d - 1) * pressure(d) ** PRESSURE.atk,
  weaponD: (L, rarityMult, typeMult) => 7 * 1.115 ** (L - 1) * rarityMult * typeMult,
  armorHp: (L, rarityMult) => 22 * 1.10 ** (L - 1) * rarityMult,
  xpToNext: L => Math.round(45 * 1.13 ** (L - 1)),
  enemyXp: d => 3.6 * PRESSURE.xp ** (d - 1),
  enemyGold: d => 2 * 1.09 ** (d - 1),
  salvageShards: (L, rarityIdx) => Math.round((1 + L * 0.25) * (1 + rarityIdx) ** 2),
  roomIndex: (biome, room) => (biome - 1) * 12 + room,
};

export const COMBAT = {
  jabMult: 0.08,          // jab damage = 0.08 · D
  jabCdCut: 0.07,         // each jab cuts the remaining weapon cooldown by this many seconds
  jabMaxPerSec: 8,
  baseCrit: 0.05,
  critMult: 2,
  bigCrit: 3,             // ≥ 3× a normal hit: screen punch
  hitStopBig: 0.06,
  hitStopKill: 0.035,
  frenzyPips: 5,
  frenzyPerHit: 1,
  frenzyPerJab: 0.25,
  frenzyTime: 4,
  frenzyMult: 1.5,
  frenzyDecay: 1,         // pips per second once you stop building it
  frenzyDecayDelay: 2,
  windupNormal: 0.6,
  windupElite: 1.0,
  blockCharges: 2,
  blockRecharge: 3,
  blockRechargeDelay: 0.5,
  parryWindow: 0.20,
  parryStun: 1,
  parryReflect: 0.5,      // × D
  drCap: 0.6,
  addCap: 3,              // additive damage pool cap (+300%)
  roomHeal: 0.15,
  burnPct: 0.15, burnTime: 3,             // enemies: 15% D per s for 3 s
  poisonPct: 0.04, poisonMax: 10,         // per stack per s
  freezeImmune: 3,
  weakMult: 0.7,
  playerBurnPct: 0.02, playerPoisonPct: 0.01, playerPoisonMax: 5,
};

export const PLAYER = {
  baseHp: 100,
  perLevel: 0.02,
  maxLevel: 60,
  skillSlotLevels: [1, 5, 12, 20],
};

export const DROPS = {
  normal: 0.12,
  elite: 1,
  miniBossItems: 2,
  bossItems: 3,
  pity: 30, // drops without epic+ → guaranteed epic
  // rarity weights per biome: common … legendary
  rarityWeights: { 1: [62, 27, 8.5, 2.2, 0.3, 0, 0] },
  charmChance: 0.12, // share of item drops that are charms
  eliteTokenChance: 0.25,
  uniqueChance: 0.1,       // a boss's unique weapon after the first (guaranteed) one
};

export const RUN = {
  rooms: 12,
  miniBossRoom: 6,
  bossRoom: 12,
  doors: [
    { type: 'fight', weight: 45 },
    { type: 'elite', weight: 14, minRoom: 3 },
    { type: 'treasure', weight: 12 },
    { type: 'shrine', weight: 8 },
    { type: 'event', weight: 14 },
  ],
  introTime: 0.75,        // arrival: camera bounce + room banner, then the wave makes its entrance
  bossIntroTime: 3.2,     // screen dims + rumble (0.8 s), then the intro card
  clearTime: 1.6,         // slow-mo last kill, CLEARED stamp, loot vacuum
  walkTime: 2.1,          // door transition: choose, swing open, walk in, descend, arrive (tap skips)
  descendTime: 1.9,       // biome start from the title
  waveGap: 0.5,           // pause between waves (wave 2 makes its entrance)
}

// Entrance animation length per enemy (s). Entering enemies cannot be tapped and do not attack yet.
export const ENTRANCE = {
  // per-enemy lengths live on the enemy def (enterDur); these are the shared ones
  goldgoblin: 1.3, chest: 0.6, elite: 0.95, mini: 1.0, boss: 1.1, default: 0.6,
};

// Number formatting: 1,234 → 12.3K → 4.56M → 7.89B → 1.2T → aa, ab …
export function fmt(n) {
  if (!isFinite(n)) return '?';
  n = Math.floor(n);
  if (n < 0) return '-' + fmt(-n);
  if (n < 10000) return n >= 1000 ? `${Math.floor(n / 1000)},${String(n % 1000).padStart(3, '0')}` : String(n);
  const units = ['K', 'M', 'B', 'T'];
  let i = -1, v = n;
  while (v >= 1000) { v /= 1000; i++; }
  let u = units[i];
  if (!u) { const k = i - 4; u = String.fromCharCode(97 + Math.floor(k / 26)) + String.fromCharCode(97 + (k % 26)); }
  const s = v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2);
  return s.replace(/\.?0+$/, '') + u;
}
