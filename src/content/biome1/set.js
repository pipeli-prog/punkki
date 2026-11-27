// Rat King's Regalia (biome 1 boss set). Icons: content/biome1/view.js (SET_ICON).
import { SETS } from '../../data/sets.js';

SETS.ratking = {
  name: "Rat King's Regalia",
  short: 'Rat King',
  home: 'Biome 1 boss',
  ramp: 'V',
  pieces: {
    helm: { name: "Rat King's Crown", stat: 'goldPct', v: 0.10, desc: '+10% gold' },
    chest: { name: 'Royal Rat Robe', stat: 'hpPct', v: 0.08, desc: '+8% max HP' },
    gloves: { name: 'Gnawing Claws', stat: 'jabPct', v: 0.25, desc: 'Jabs +25% damage' },
    boots: { name: 'Scurrying Boots', stat: 'dodge', v: 0.10, desc: '+10% dodge' },
  },
  two: { name: 'Tithe', desc: 'Kills drop a coin', killCoin: 1 },
  full: { name: 'Royal Court', desc: 'Every 8th kill summons 2 rat minions for 10 s. Piece powers x2.', every: 8, minions: 2, time: 10, dmg: 0.35, rate: 0.7 },
};
