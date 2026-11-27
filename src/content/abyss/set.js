// Sets 11 and 12 (Abyss boss sets): Phoenix Plumage and Singularity Frame.
import { SETS } from '../../data/sets.js';

SETS.phoenix = {
  name: 'Phoenix Plumage', short: 'Phoenix', home: 'Abyss boss', ramp: 'O',
  pieces: {
    helm: { name: 'Phoenix Crest', stat: 'crit', v: 0.08, desc: '+8% crit chance' },
    chest: { name: 'Plumage Robe', stat: 'hpPct', v: 0.15, desc: '+15% max HP' },
    gloves: { name: 'Talon Grips', stat: 'burnChance', v: 0.18, desc: '18% chance to burn' },
    boots: { name: 'Ashen Treads', stat: 'dodge', v: 0.1, desc: '+10% dodge' },
  },
  two: { name: 'Rebirth', desc: 'Revive once at 30% HP, regen 0.4% HP/s', stats: { revive: 0.3, regen: 0.004 } },
  full: { name: 'Eternal Flame', desc: 'Guardian angel every 60 s, +30% more revive HP. Piece powers x2.', flag: 'guardian', stats: { revive: 0.3 } },
};
SETS.singularity = {
  name: 'Singularity Frame', short: 'Singularity', home: 'Abyss boss', ramp: 'W',
  pieces: {
    helm: { name: 'Singularity Visor', stat: 'dmgPct', v: 0.08, desc: '+8% damage' },
    chest: { name: 'Event Frame', stat: 'hpPct', v: 0.15, desc: '+15% max HP' },
    gloves: { name: 'Collapse Grips', stat: 'echo', v: 0.1, desc: '10% double strike' },
    boots: { name: 'Gravity Boots', stat: 'dodge', v: 0.1, desc: '+10% dodge' },
  },
  two: { name: 'Gravity Well', desc: '+12% damage, +8% crit damage', stats: { dmgPct: 0.12, critDmg: 0.08 } },
  full: { name: 'Singularity', desc: 'Your weapon always strikes twice. +20% damage. Piece powers x2.', flag: 'twinsouls', stats: { dmgPct: 0.2 } },
};
