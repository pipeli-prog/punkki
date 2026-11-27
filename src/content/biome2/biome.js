// Biome 2: the Fungal Grotto. bg/ambient/lights/stairs name generators registered in content/biome2/view.js.
import { BIOMES } from '../../data/biomes.js';

BIOMES[2] = {
  name: 'Fungal Grotto',
  pool: [['spider', 26, 1], ['sporepuff', 20, 1], ['bee', 14, 2], ['mimic', 8, 3], ['druid', 10, 4], ['spider', 8, 6]],
  elites: ['spider', 'sporepuff', 'druid'],
  mini: 'sporeshroom',
  boss: 'broodmother',
  set: 'broodweave',
  unique: { type: 'katana', r: 4 },
  goblinGold: 14,
  doorLeaf: 'V', // ramp of the closed door leaf drawn by ui/doors.js (V = mushroom cap, W = bone coffin lid, S = iron mine gate)
  doorStyle: 'mushroom', // DOOR_STYLES name (content/bkit/bg.js) painted into the back-wall arch
  bg: 'grotto', ambient: 'grotto', lights: 'grotto', stairs: 'grotto',
};
