// Item generation, naming, power and salvage (DESIGN §5, §6).
import { RARITIES, WEAPONS, ARMOR, CHARMS, MODS } from '../data/items.js';
import { SETS, SET_SLOTS } from '../data/sets.js';
import { SCALE, DROPS } from '../data/balance.js';
import { SKILLS } from '../data/skills.js';

export const isArmor = slot => slot in ARMOR;

export function rollRarity(rng, biome = 1, luck = 0, bonus = 0) {
  const w = DROPS.rarityWeights[biome] || DROPS.rarityWeights[1];
  const idx = rng.weighted(w.map((v, i) => i), i => w[i] * (1 + luck) ** i);
  return Math.min(5, idx + bonus);
}

function rollMods(rng, kind, n, r) {
  const pool = Object.entries(MODS).filter(([, m]) => m.kind === kind);
  const out = [];
  for (let i = 0; i < n; i++) {
    const left = pool.filter(([id]) => !out.some(m => m.id === id));
    if (!left.length) break;
    const [id] = rng.weighted(left, ([, m]) => m.w);
    const t = Math.max(0, Math.min(4, Math.floor(r * 0.75) + rng.int(-1, 1)));
    out.push({ id, t });
  }
  return out;
}

// spec: { slot?, type?, r?, L, set?, biome?, luck?, bonus? }
export function makeItem(profile, rng, spec) {
  const r = spec.r ?? rollRarity(rng, spec.biome, spec.luck, spec.bonus);
  const slot = spec.slot ?? (rng.chance(DROPS.skillChance || 0) ? 'skill' : rng.chance(DROPS.charmChance) ? 'charm' : rng.chance(0.42) ? 'weapon' : rng.pick(SET_SLOTS));
  const it = { id: profile.nextId++, slot, r, L: Math.max(1, Math.round(spec.L ?? 1)), set: null, mods: [], isNew: true };
  if (slot === 'weapon') {
    it.type = spec.type ?? rng.pick(Object.keys(WEAPONS).filter(k => !WEAPONS[k].unique)); // uniques only drop from their boss
    it.mods = rollMods(rng, 'weapon', RARITIES[r].mods, r);
  } else if (slot === 'charm') {
    it.type = spec.type ?? rng.pick(Object.keys(CHARMS));
  } else if (slot === 'skill') {
    it.type = spec.type ?? rng.pick(Object.keys(SKILLS)); // skill item: rarity = skill tier (src/meta)
  } else {
    it.type = slot;
    it.set = spec.set ?? null;
    it.mods = rollMods(rng, 'armor', RARITIES[r].mods + (it.set ? 0 : 1), r);
  }
  return it;
}

export function itemName(it) {
  if (it.set) return SETS[it.set].pieces[it.slot].name;
  if (it.slot === 'weapon' && WEAPONS[it.type].unique) return WEAPONS[it.type].name;
  if (it.slot === 'weapon') return WEAPONS[it.type].skins?.[it.r] || `${RARITIES[it.r].prefix} ${WEAPONS[it.type].name}`;
  if (it.slot === 'skill') return SKILLS[it.type]?.name || 'Skill';
  if (it.slot === 'charm') return CHARMS[it.type].name;
  return `${RARITIES[it.r].prefix} ${ARMOR[it.slot].name}`;
}

export const empMult = it => 1 + 0.1 * (it.emp || 0); // Forge Empower I–X
export const weaponD = it => SCALE.weaponD(it.L, RARITIES[it.r].mult, WEAPONS[it.type].mult) * empMult(it);
export const armorHp = it => SCALE.armorHp(it.L, RARITIES[it.r].mult) * empMult(it);
export const charmValue = it => CHARMS[it.type].v[it.r];
export const modValue = m => MODS[m.id].v[m.t];

// Rough score used by equip-best and the +/- compare arrows.
export function itemPower(it) {
  const modBonus = 1 + it.mods.length * 0.08 + it.mods.reduce((s, m) => s + m.t * 0.02, 0);
  if (it.slot === 'weapon') return (weaponD(it) / WEAPONS[it.type].cd) * (it.type === 'dagger' ? 1.12 : 1) * modBonus;
  if (it.slot === 'charm' || it.slot === 'skill') return (it.r + 1) * 10 + it.L * 0.1;
  return armorHp(it) * modBonus * (it.set ? 1.15 : 1);
}

export const salvageValue = it => SCALE.salvageShards(it.L, it.r);

// The set piece drop is always one you do not own yet (smart loot).
export function makeSetPiece(profile, rng, setId, L, r) {
  const owned = new Set(profile.items.filter(i => i.set === setId).map(i => i.slot));
  const missing = SET_SLOTS.filter(s => !owned.has(s));
  const slot = rng.pick(missing.length ? missing : SET_SLOTS);
  return makeItem(profile, rng, { slot, set: setId, L, r });
}

// A normal drop with bad-luck protection.
export function rollDrop(profile, rng, { L, biome = 1, luck = 0, bonus = 0 }) {
  let r = rollRarity(rng, biome, luck, bonus);
  profile.pity = (profile.pity || 0) + 1;
  if (r >= 3) profile.pity = 0;
  else if (profile.pity >= DROPS.pity) { r = 3; profile.pity = 0; }
  return makeItem(profile, rng, { L, r, biome });
}
