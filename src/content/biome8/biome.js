// Biome 8: the Void Rift.
import { BIOMES } from '../../data/biomes.js';

BIOMES[8] = {
  name: 'Void Rift',
  pool: [['invader', 14, 1], ['alien', 12, 1], ['genie', 14, 2], ['dna', 12, 2], ['void', 12, 3], ['curse', 8, 3], ['enchanter', 8, 3]],
  elites: ['genie', 'dna', 'void'],
  mini: 'colossus',
  boss: 'singularitycore',
  set: 'voidwalker',
  uniques: [{ type: 'lightsaber', r: 4 }, { type: 'deathray', r: 4 }, { type: 'voidblade', r: 4 }],
  goblinGold: 14,
  bg: 'rift',
  ambient: 'rift',
  lights: 'riftlight',
  doorStyle: 'void',
  stairs: 'rift',
  music: 8,
};
