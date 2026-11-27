// Biome 1 (Mossy Cellar) enemies, mini-boss and boss. Fields: see ARCHITECTURE.md "New enemy".
// hp/atk are multipliers on SCALE.enemyHp/enemyAtk at the room index d; interval = s between attacks.
// entrance: name in ui/anim.js ENTRANCES (scurry, march, swoop, drop, flicker, peek, thud, burst, bossdrop).
import { registerEnemies } from '../../data/enemies.js';

registerEnemies({
  rat: { entrance: 'scurry', enterDur: 0.55, name: 'Rat', sprite: 'rat', hp: 1.5, atk: 0.85, interval: 3.2, tip: 'Bites. Block the bite, then punish.' },
  wisp: { entrance: 'flicker', enterDur: 0.65, name: 'Wisp', sprite: 'wisp', hp: 0.8, atk: 0.5, interval: 2.2, flying: true, tip: 'Fragile and quick. Kill it first.' },
  bat: { entrance: 'swoop', enterDur: 0.75, name: 'Bat', sprite: 'bat', hp: 1.05, atk: 1.0, interval: 3.0, flying: true, tip: 'Swoops hard. Bows love bats.' },
  ant: { entrance: 'march', enterDur: 0.6, name: 'Ant', sprite: 'ant', hp: 0.5, atk: 0.35, interval: 2.6, pack: 3, xp: 0.4, gold: 0.4, tip: 'Comes in swarms. Axes cleave them.' },
  slime: { entrance: 'drop', enterDur: 0.7, name: 'Slime', sprite: 'slime', hp: 2.0, atk: 0.75, interval: 3.6, split: { into: 'slimelet', n: 2 }, tip: 'Splits in two when it pops.' },
  slimelet: { name: 'Slimelet', sprite: 'slimelet', hp: 0.5, atk: 0.3, interval: 2.8, xp: 0.3, gold: 0.3, noLoot: true },
  rat_minion: { name: 'Royal Rat', sprite: 'rat', hp: 0.55, atk: 0.7, interval: 3.0, xp: 0.3, gold: 0.3, noLoot: true },

  tombstone: { name: 'Tombstone', sprite: 'tombstone', object: true, taps: 3, fuse: 4.5, spawn: 'rat_minion', tip: 'Tap 3x before it cracks open.' },

  gravedigger: { entrance: 'bossdrop',
    name: 'Grave Digger', sprite: 'gravedigger', mini: true, hp: 26, atk: 1.35, interval: 3.0,
    heavy: { name: 'SHOVEL SLAM', every: 3, windup: 1.4, mult: 2.6 },
    tomb: { every: 9, max: 2 },
    phases: [{ at: 0.5, name: 'DIGS FASTER', tombEvery: 6, interval: 0.85 }],
    tip: 'Break tombstones before they crack. Parry the shovel.',
  },
  ratking: { entrance: 'bossdrop',
    name: 'Rat King', sprite: 'ratking', boss: true, hp: 34, atk: 1.5, interval: 2.8,
    summon: { every: 10, enemy: 'rat_minion', n: 2, cap: 4 },
    guard: { min: 2, reduce: 0.5 },   // with ≥ 2 rats alive the King takes 50% less damage
    phases: [
      { at: 0.66, name: 'ROYAL WRATH', heavy: { name: 'CROWN TOSS', every: 3, windup: 1.6, mult: 2.8 } },
      { at: 0.33, name: 'PLAGUE KING', interval: 0.75, plague: { name: 'PLAGUE CLOUD', every: 11, windup: 2.2, mult: 2.4, poison: 3 } },
    ],
    tip: 'Clear his guards, parry the crown, stun the plague.',
  },
});
