// Set 6: Tidecaller's Scales (Possessed Knight set). Unique weapon: Trident.
import { SETS } from '../../data/sets.js';
import { registerWeapon } from '../../data/registry.js';

SETS.tidecaller = {
  name: "Tidecaller's Scales", short: 'Tidecaller', home: 'Biome 6 boss', ramp: 'T',
  pieces: {
    helm: { name: 'Kelp Crown', stat: 'regen', v: 0.003, desc: 'Regen 0.3% HP/s' },
    chest: { name: "Tidecaller's Scales", stat: 'hpPct', v: 0.12, desc: '+12% max HP' },
    gloves: { name: 'Riptide Grips', stat: 'poisonChance', v: 0.12, desc: '12% chance to poison' },
    boots: { name: 'Tide Treaders', stat: 'dodge', v: 0.07, desc: '+7% dodge' },
  },
  two: { name: 'Undertow', desc: 'Regen +0.4% HP/s', stats: { regen: 0.004 } },
  full: { name: 'Tidecaller', desc: 'Blocks deal 100% damage, +8% damage reduction. Piece powers x2.', stats: { spikedBlock: 1, dr: 0.08 } },
};

registerWeapon('trident', { name: 'Trident', unique: true, home: 'Possessed Knight', cd: 1.5, mult: 1.7, trait: 'Pierces armor, 15% poison', pierce: true, add: { poisonChance: 0.15 } });
