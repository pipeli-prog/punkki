// Items: rarities, weapon types, armor, charms and mods (DESIGN §5). Values only; logic in sim/loot.js.

export const RARITIES = [
  { id: 'common', name: 'Common', mult: 1.00, mods: 0, prefix: 'Rusty' },
  { id: 'uncommon', name: 'Uncommon', mult: 1.25, mods: 1, prefix: 'Sturdy' },
  { id: 'rare', name: 'Rare', mult: 1.55, mods: 1, prefix: 'Fine' },
  { id: 'epic', name: 'Epic', mult: 1.95, mods: 2, prefix: 'Runed' },
  { id: 'legendary', name: 'Legendary', mult: 2.45, mods: 2, prefix: 'Ancient' },
  { id: 'mythical', name: 'Mythical', mult: 3.10, mods: 3, prefix: 'Mythic' },
  { id: 'singularity', name: 'Singularity', mult: 4.00, mods: 4, prefix: 'Singular' },
];

// cd in seconds, mult = damage multiplier. DPS per type within ±10% on purpose.
export const WEAPONS = {
  dagger: { name: 'Dagger', cd: 0.7, mult: 0.72, trait: '+15% crit chance', crit: 0.15 },
  sword: { name: 'Sword', cd: 1.3, mult: 1.30, trait: 'Frenzy builds twice as fast', frenzy: 1 },
  spear: { name: 'Spear', cd: 1.7, mult: 1.75, trait: 'Pierces armor and shields', pierce: true },
  axe: { name: 'Axe', cd: 2.1, mult: 2.25, trait: 'Cleave: 40% to neighbours', cleave: 0.4 },
  hammer: { name: 'Hammer', cd: 2.8, mult: 3.10, trait: 'Stuns 0.6 s, breaks shields', stun: 0.6, pierce: true },
  bow: { name: 'Bow', cd: 1.8, mult: 1.80, trait: 'x1.6 vs flying enemies', vsFlying: 1.6 },
  knuckles: { name: 'Knuckles', cd: 0.45, mult: 0.46, trait: 'Jabs x3, recharge 2x', jabMult: 3, jabCut: 2 },
  staff: { name: 'Staff', cd: 2.2, mult: 2.00, trait: 'Skills -15% CD, +25% dmg', skillCd: 0.15, skillDmg: 0.25 },
};

export const ARMOR = {
  helm: { name: 'Helm' },
  chest: { name: 'Tunic' },
  gloves: { name: 'Gloves' },
  boots: { name: 'Boots' },
};

export const SLOTS = ['weapon', 'helm', 'chest', 'gloves', 'boots', 'charm'];

// Charms: value per rarity index (common … singularity). stat = which pool it feeds.
export const CHARMS = {
  whetstone: { name: 'Whetstone', stat: 'critDmg', v: [0.2, 0.3, 0.4, 0.55, 0.7, 0.9, 1.2], desc: v => `+${pct(v)} crit damage` },
  tome: { name: 'Tome of Insight', stat: 'xpPct', v: [0.1, 0.15, 0.22, 0.3, 0.4, 0.55, 0.75], desc: v => `+${pct(v)} XP` },
  oldcoin: { name: 'Old Coin', stat: 'goldPct', v: [0.12, 0.18, 0.25, 0.35, 0.5, 0.7, 1], desc: v => `+${pct(v)} gold` },
  chronos: { name: 'Chronos Dial', stat: 'allCd', v: [0.05, 0.07, 0.09, 0.12, 0.15, 0.2, 0.25], desc: v => `-${pct(v)} all cooldowns` },
  vamp: { name: 'Vampire Tooth', stat: 'lifesteal', v: [0.01, 0.015, 0.02, 0.03, 0.04, 0.05, 0.07], desc: v => `Heal ${pct(v)} of damage` },
  phoenix: { name: 'Phoenix Feather', stat: 'revive', v: [0.2, 0.25, 0.3, 0.35, 0.4, 0.5, 0.6], desc: v => `Revive once per run at ${pct(v)}` },
  giant: { name: "Giant's Finger", stat: 'bossDmg', v: [0.1, 0.15, 0.2, 0.3, 0.4, 0.55, 0.75], desc: v => `+${pct(v)} boss damage` },
  obsidian: { name: 'Obsidian Shard', stat: 'dr', v: [0.03, 0.04, 0.06, 0.08, 0.1, 0.13, 0.16], desc: v => `+${pct(v)} damage reduction` },
  clover: { name: 'Lucky Clover', stat: 'luck', v: [0.1, 0.15, 0.22, 0.3, 0.4, 0.55, 0.75], desc: v => `+${pct(v)} drop rarity` },
  hourglass: { name: 'Hourglass', stat: 'roomHeal', v: [0.05, 0.07, 0.09, 0.12, 0.15, 0.2, 0.25], desc: v => `+${pct(v)} room-clear heal` },
};

// Mods. Tier I–V values. kind: weapon | armor.
export const MODS = {
  fire: { kind: 'weapon', name: 'Fire', stat: 'burnChance', v: [0.1, 0.15, 0.2, 0.25, 0.3], w: 10, desc: v => `${pct(v)} chance to burn` },
  keen: { kind: 'weapon', name: 'Keen', stat: 'crit', v: [0.03, 0.05, 0.07, 0.09, 0.12], w: 10, desc: v => `+${pct(v)} crit chance` },
  frost: { kind: 'weapon', name: 'Frost', stat: 'freezeChance', v: [0.05, 0.07, 0.09, 0.11, 0.14], w: 6, desc: v => `${pct(v)} chance to freeze` },
  venom: { kind: 'weapon', name: 'Venom', stat: 'poisonChance', v: [0.15, 0.2, 0.3, 0.4, 0.5], w: 8, desc: v => `${pct(v)} chance to poison` },
  hunter: { kind: 'weapon', name: 'Hunter', stat: 'vsNormal', v: [0.08, 0.12, 0.16, 0.2, 0.25], w: 8, desc: v => `+${pct(v)} vs normal foes` },
  execu: { kind: 'weapon', name: 'Executioner', stat: 'vsLow', v: [0.15, 0.2, 0.3, 0.4, 0.5], w: 7, desc: v => `+${pct(v)} vs foes <30% HP` },
  shock: { kind: 'weapon', name: 'Shock', stat: 'stunChance', v: [0.04, 0.06, 0.08, 0.1, 0.12], w: 6, desc: v => `${pct(v)} chance to stun` },
  plunder: { kind: 'weapon', name: 'Plunder', stat: 'goldPct', v: [0.1, 0.15, 0.2, 0.3, 0.4], w: 7, desc: v => `+${pct(v)} gold` },
  leech: { kind: 'weapon', name: 'Lifesteal', stat: 'lifesteal', v: [0.01, 0.015, 0.02, 0.03, 0.04], w: 6, desc: v => `Heal ${pct(v)} of damage` },
  might: { kind: 'weapon', name: 'Might', stat: 'dmgPct', v: [0.06, 0.09, 0.12, 0.16, 0.2], w: 10, desc: v => `+${pct(v)} damage` },
  vitality: { kind: 'armor', name: 'Vitality', stat: 'hpPct', v: [0.04, 0.06, 0.08, 0.1, 0.14], w: 10, desc: v => `+${pct(v)} max HP` },
  plated: { kind: 'armor', name: 'Plated', stat: 'dr', v: [0.02, 0.03, 0.04, 0.05, 0.06], w: 8, desc: v => `+${pct(v)} damage reduction` },
  thorns: { kind: 'armor', name: 'Thorns', stat: 'thorns', v: [0.1, 0.15, 0.2, 0.3, 0.4], w: 6, desc: v => `Reflect ${pct(v)} of damage taken` },
  regen: { kind: 'armor', name: 'Regen', stat: 'regen', v: [0.002, 0.003, 0.004, 0.005, 0.007], w: 6, desc: v => `Regen ${pct(v, 1)} HP/s` },
  greed: { kind: 'armor', name: 'Greed', stat: 'goldPct', v: [0.05, 0.08, 0.12, 0.16, 0.2], w: 7, desc: v => `+${pct(v)} gold` },
  wisdom: { kind: 'armor', name: 'Wisdom', stat: 'xpPct', v: [0.05, 0.08, 0.12, 0.16, 0.2], w: 7, desc: v => `+${pct(v)} XP` },
  evasion: { kind: 'armor', name: 'Evasion', stat: 'dodge', v: [0.02, 0.03, 0.04, 0.05, 0.06], w: 6, desc: v => `+${pct(v)} dodge` },
  spiked: { kind: 'armor', name: 'Spiked Block', stat: 'spikedBlock', v: [0.5, 0.75, 1, 1.5, 2], w: 6, desc: v => `Blocks deal ${pct(v)} dmg` },
};

export const TIERS = ['I', 'II', 'III', 'IV', 'V'];

export function pct(v, digits = 0) {
  return (v * 100).toFixed(digits).replace(/\.0+$/, '') + '%';
}
