// Sets 9 and 10 (DESIGN §13): the Rift sets, dropped by rift bosses / rift clears (content/modes/rifts.js picks any set
// whose home mentions "Rift"). Riftwalker's Garb (boss killer, skills) and Chrono Mantle (tempo, sustain).
import { SETS } from '../../data/sets.js';

SETS.riftwalker = {
  name: "Riftwalker's Garb", short: 'Riftwalker', home: 'Rift boss', ramp: 'T',
  pieces: {
    helm: { name: 'Riftwalker Hood', stat: 'scd', v: 0.08, desc: '-8% skill cooldowns' },
    chest: { name: 'Fold Cloak', stat: 'hpPct', v: 0.12, desc: '+12% max HP' },
    gloves: { name: 'Phase Grips', stat: 'crit', v: 0.06, desc: '+6% crit chance' },
    boots: { name: 'Blink Boots', stat: 'dodge', v: 0.08, desc: '+8% dodge' },
  },
  two: { name: 'Slipstream', desc: '-6% all cooldowns, +8% damage', stats: { allCd: 0.06, dmgPct: 0.08 } },
  full: { name: 'Between Worlds', desc: 'Bosses take +25% damage, +12% damage. Piece powers x2.', stats: { bossDmg: 0.25, dmgPct: 0.12 } },
};
SETS.chrono = {
  name: 'Chrono Mantle', short: 'Chrono', home: 'Rift boss', ramp: 'B',
  pieces: {
    helm: { name: 'Chrono Crown', stat: 'wcd', v: 0.06, desc: '-6% weapon cooldown' },
    chest: { name: 'Hourglass Plate', stat: 'hpPct', v: 0.12, desc: '+12% max HP' },
    gloves: { name: 'Tick Gauntlets', stat: 'echo', v: 0.06, desc: '6% double strike' },
    boots: { name: 'Second Steps', stat: 'roomHeal', v: 0.05, desc: 'Heal +5% per room' },
  },
  two: { name: 'Borrowed Time', desc: '+1 block charge, regen 0.4% HP/s', stats: { charges: 1, regen: 0.004 } },
  full: { name: 'Stopped Clock', desc: '12% of hits freeze, +15% damage. Piece powers x2.', stats: { freezeChance: 0.12, dmgPct: 0.15 } },
};
