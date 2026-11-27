// Set 7: Infernal Warplate (Warlord set). Unique weapon: Excalibur.
import { SETS } from '../../data/sets.js';
import { registerWeapon } from '../../data/registry.js';

SETS.warplate = {
  name: 'Infernal Warplate', short: 'Warplate', home: 'Biome 7 boss', ramp: 'R',
  pieces: {
    helm: { name: 'Warlord Visor', stat: 'crit', v: 0.05, desc: '+5% crit chance' },
    chest: { name: 'Forgeheart Plate', stat: 'hpPct', v: 0.12, desc: '+12% max HP' },
    gloves: { name: 'Emberfist Gauntlets', stat: 'burnChance', v: 0.12, desc: '12% chance to burn' },
    boots: { name: 'Slag Greaves', stat: 'dmgPct', v: 0.06, desc: '+6% damage' },
  },
  two: { name: 'Ember Aura', desc: '+10% damage, +4% crit', stats: { dmgPct: 0.1, crit: 0.04 } },
  full: { name: 'Hellforged', desc: 'All your damage burns. Piece powers x2.', flag: 'inferno' },
};

registerWeapon('excalibur', { name: 'Excalibur', unique: true, home: 'Infernal Warlord', cd: 2.0, mult: 2.4, trait: '+10% crit, +25% boss damage', crit: 0.1, add: { bossDmg: 0.25 } });
