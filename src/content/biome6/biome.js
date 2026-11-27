// Biome 6: the Sunken Temple.
import { BIOMES } from '../../data/biomes.js';

BIOMES[6] = {
  name: 'Sunken Temple',
  pool: [['shark', 18, 1], ['scorpion', 14, 1], ['jellyfish', 12, 2], ['gargoyle', 14, 2], ['mermaid', 10, 3]],
  elites: ['shark', 'gargoyle', 'scorpion'],
  mini: 'hydra',
  boss: 'possessedknight',
  set: 'tidecaller',
  unique: { type: 'trident', r: 4 },
  goblinGold: 14,
  bg: 'sunken',
  ambient: 'sunken',
  lights: 'tideglow',
  doorStyle: 'temple',
  stairs: 'sunken',
  music: 6,
};
