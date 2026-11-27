// Biome 3: the Bone Crypt.
import { BIOMES } from '../../data/biomes.js';

BIOMES[3] = {
  name: 'Bone Crypt',
  pool: [['skeleton', 28, 1], ['zombie', 18, 1], ['crow', 16, 2], ['vampire', 10, 3], ['banshee', 10, 4], ['skeleton', 6, 7]],
  elites: ['skeleton', 'zombie', 'vampire'],
  mini: 'skeletongang',
  boss: 'lich',
  set: 'lichshroud',
  unique: { type: 'reaper', r: 4 },
  goblinGold: 14,
  doorLeaf: 'W', // ramp of the closed door leaf drawn by ui/doors.js (V = mushroom cap, W = bone coffin lid, S = iron mine gate)
  doorStyle: 'coffin', // DOOR_STYLES name (content/bkit/bg.js) painted into the back-wall arch
  bg: 'crypt', ambient: 'crypt', lights: 'crypt', stairs: 'crypt',
};
