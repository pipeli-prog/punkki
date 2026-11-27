// Set 8: Void Walker (Singularity Core set). Uniques: Lightsaber, Deathray (hold-to-beam), Void Blade.
import { SETS } from '../../data/sets.js';
import { registerWeapon } from '../../data/registry.js';

SETS.voidwalker = {
  name: 'Void Walker', short: 'Void Walker', home: 'Biome 8 boss', ramp: 'V',
  pieces: {
    helm: { name: 'Void Visor', stat: 'crit', v: 0.06, desc: '+6% crit chance' },
    chest: { name: 'Rift Mantle', stat: 'hpPct', v: 0.12, desc: '+12% max HP' },
    gloves: { name: 'Singularity Grips', stat: 'echo', v: 0.08, desc: '8% double strike' },
    boots: { name: 'Starstep Boots', stat: 'dodge', v: 0.08, desc: '+8% dodge' },
  },
  two: { name: 'Rift Step', desc: '+10% double strike, +6% chain', stats: { echo: 0.1, chain: 0.06 } },
  full: { name: 'Event Horizon', desc: 'Double strikes can echo again. +20% chain. Piece powers x2.', flag: 'mirror', stats: { chain: 0.2 } },
};

registerWeapon('lightsaber', { name: 'Lightsaber', unique: true, home: 'Singularity Core', cd: 0.85, mult: 1.0, trait: '+10% crit, wider parry window', crit: 0.1, parry: 0.12 });
registerWeapon('deathray', { name: 'Deathray', unique: true, home: 'Singularity Core', cd: 1.0, mult: 0.45, trait: 'HOLD to beam: damage ramps up, overheats in 4 s', beam: 1.45 });
registerWeapon('voidblade', { name: 'Void Blade', unique: true, home: 'Singularity Core', cd: 3.0, mult: 3.8, trait: 'Cleaves 60%, heals 4%', cleave: 0.6, add: { lifesteal: 0.04 } });
