// Lich's Shroud (biome 3 boss set) + the Reaper (unique axe: executes non-bosses below 15%).
import { SETS } from '../../data/sets.js';
import { registerWeapon } from '../../data/registry.js';

SETS.lichshroud = {
  name: "Lich's Shroud", short: 'Shroud', home: 'Biome 3 boss', ramp: 'V',
  pieces: {
    helm: { name: 'Shroud Cowl', stat: 'scd', v: 0.08, desc: 'Skill cooldown -8%' },
    chest: { name: 'Lich Robes', stat: 'hpPct', v: 0.10, desc: '+10% max HP' },
    gloves: { name: 'Grave Grips', stat: 'skillBonus', v: 0.15, desc: 'Skills +15% damage' },
    boots: { name: 'Wraith Wraps', stat: 'timerBonus', v: 1, desc: '+1 s on frenzy and haste timers' },
  },
  two: { name: 'Soul Siphon', desc: 'Kills heal 2% HP', stats: { killHeal: 0.02 } },
  full: { name: 'Undying', desc: 'Once per room a lethal hit leaves you at 1 HP and raises a skeleton guard. Piece powers x2.', flag: 'undying' },
};

registerWeapon('reaper', {
  name: 'Reaper', cd: 2.1, mult: 2.4, trait: 'Executes non-bosses below 15% HP', cleave: 0.4, execute: 0.15, unique: true,
});
