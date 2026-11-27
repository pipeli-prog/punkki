// Biome 5: the Frozen Depths.
import { BIOMES } from '../../data/biomes.js';

BIOMES[5] = {
  name: 'Frozen Depths',
  pool: [['yeti', 18, 1], ['lumiukko', 14, 1], ['assassin', 16, 2], ['shaman', 12, 3], ['totem', 8, 3], ['thundercloud', 12, 4]],
  elites: ['yeti', 'assassin', 'shaman'],
  mini: 'frostwraith',
  boss: 'giantbat',
  set: 'frostborn',
  unique: { type: 'bloodthirster', r: 4 },
  goblinGold: 14,
  bg: 'frozen',
  ambient: 'frozen',
  lights: 'frostlight',
  doorStyle: 'ice',
  stairs: 'frozen',
  music: 5,
};
