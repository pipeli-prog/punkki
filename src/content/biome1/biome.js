// Biome 1: the Mossy Cellar. bg/ambient name the view generators registered in content/biome1/view.js.
import { BIOMES } from '../../data/biomes.js';

BIOMES[1] = {
  name: 'Mossy Cellar',
  // enemy pool: [id, weight, fromRoom]
  pool: [['rat', 30, 1], ['wisp', 20, 1], ['ant', 16, 2], ['bat', 18, 3], ['slime', 16, 4]],
  elites: ['rat', 'bat', 'slime'],
  mini: 'gravedigger',
  boss: 'ratking',
  set: 'ratking',
  goblinGold: 14, // golden goblin gold per tap, × d (linear in depth)
  bg: 'cellar',
  ambient: 'cellar',
};
