// Enemy registry (DESIGN §10). Biome enemies live in src/content/biomeN/enemies.js and register here. hp/atk are multipliers on SCALE.enemyHp/enemyAtk at the room index d.
// interval = seconds between attacks (wind-up included in the cycle). flying: shown in the air, bows x1.6.
export const ENEMIES = {
  // core objects shared by every biome (treasure chest, golden goblin event)
  chest: { entrance: 'thud', name: 'Chest', sprite: 'chest', object: true, taps: 3 },
  goldgoblin: { entrance: 'peek', name: 'Golden Goblin', sprite: 'goblin', object: true, taps: 9999, flee: 7, goldPerTap: 0.6, tip: 'Tap fast before it flees!' },
};

export const AFFIXES = {
  armored: { name: 'Armored', desc: 'takes 35% less (pierce ignores)', armor: 0.35 },
  swift: { name: 'Swift', desc: 'attacks 35% faster', speed: 0.35 },
  vampiric: { name: 'Vampiric', desc: 'heals on hit', heal: 0.08 },
  shielded: { name: 'Shielded', desc: 'bubble every 6 s', bubble: 6 },
  enraged: { name: 'Enraged', desc: '+50% dmg below half HP', rage: 0.5 },
};
export const ELITE = { hp: 3.2, atk: 1.4, size: 1 };

export function registerEnemies(defs) { Object.assign(ENEMIES, defs); }
