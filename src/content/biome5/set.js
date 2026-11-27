// Set 5: Frostborn Plate (Giant Bat set). Unique weapon: Bloodthirster (heals on hit).
import { SETS } from '../../data/sets.js';
import { registerWeapon } from '../../data/registry.js';

SETS.frostborn = {
  name: 'Frostborn Plate', short: 'Frostborn', home: 'Biome 5 boss', ramp: 'B',
  pieces: {
    helm: { name: 'Frostborn Helm', stat: 'dr', v: 0.05, desc: '+5% damage reduction' },
    chest: { name: 'Glacier Plate', stat: 'hpPct', v: 0.12, desc: '+12% max HP' },
    gloves: { name: 'Rimefist Gauntlets', stat: 'freezeChance', v: 0.08, desc: '8% chance to freeze' },
    boots: { name: 'Snowstride Boots', stat: 'dodge', v: 0.07, desc: '+7% dodge' },
  },
  two: { name: 'Cold Snap', desc: '+15% damage vs frozen foes, +6% crit', stats: { crit: 0.06 } },
  full: { name: 'Permafrost', desc: 'Frozen enemies take +40% damage. Piece powers x2.', flag: 'glacial' },
};

registerWeapon('bloodthirster', { name: 'Bloodthirster', unique: true, home: 'Giant Bat', cd: 1.15, mult: 1.45, trait: 'Heals 5% of damage dealt', add: { lifesteal: 0.05 } });
