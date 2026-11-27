// Skills (DESIGN §9). Power scales with D; tier T = rarity index (0 in milestone 1). unlock = player level.
export const SKILLS = {
  mend: { name: 'Mend', cd: 30, unlock: 1, desc: 'Heal 25% max HP', heal: 0.25, healT: 0.03 },
  zap: { name: 'Zap', cd: 18, unlock: 2, desc: 'Hit all 1.5x, stun', dmg: 1.5, stun: 1, stunT: 0.25 },
  smash: { name: 'Smash', cd: 15, unlock: 3, desc: '4x on target, pierce', dmg: 4, dmgT: 1 },
  barrier: { name: 'Barrier', cd: 25, unlock: 4, desc: 'Absorb next 2 hits', hits: 2 },
  ignite: { name: 'Ignite', cd: 20, unlock: 6, desc: 'Burn all foes 4 s', time: 4, timeT: 1 },
  freeze: { name: 'Freeze', cd: 28, unlock: 8, desc: 'Freeze all 1.5 s', time: 1.5, timeT: 0.25 },
};
export const SKILL_TIER_CD = 0.06; // CD × (1 − 0.06·T)
