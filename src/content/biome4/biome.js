// Biome 4: the Goblin Mines.
import { BIOMES } from '../../data/biomes.js';

BIOMES[4] = {
  name: 'Goblin Mines',
  pool: [['goblin', 28, 1], ['clanker', 18, 1], ['orc', 14, 2], ['magicpot', 7, 3], ['joker', 6, 3], ['goblin', 8, 6]],
  elites: ['orc', 'clanker', 'goblin'],
  mini: 'saboteur',
  boss: 'boulder',
  set: 'sapper',
  unique: { type: 'mjolnir', r: 4 },
  goblinGold: 14,
  doorLeaf: 'S', // ramp of the closed door leaf drawn by ui/doors.js (V = mushroom cap, W = bone coffin lid, S = iron mine gate)
  doorStyle: 'shaft', // DOOR_STYLES name (content/bkit/bg.js) painted into the back-wall arch
  bg: 'mines', ambient: 'mines', lights: 'mines', stairs: 'mines',
};
