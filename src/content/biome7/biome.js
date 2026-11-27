// Biome 7: the Infernal Forge.
import { BIOMES } from '../../data/biomes.js';

BIOMES[7] = {
  name: 'Infernal Forge',
  pool: [['demon', 16, 1], ['golem', 14, 1], ['bear', 14, 1], ['masks', 14, 2], ['matryoshka', 14, 2], ['protector', 10, 3]],
  elites: ['demon', 'golem', 'masks'],
  mini: 'dragon',
  boss: 'warlord',
  set: 'warplate',
  unique: { type: 'excalibur', r: 4 },
  goblinGold: 14,
  bg: 'forge',
  ambient: 'forge',
  doorStyle: 'forge',
  stairs: 'forge',
  music: 7,
};
