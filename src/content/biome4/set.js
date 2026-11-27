// Sapper's Gear (biome 4 boss set) + Mjolnir (unique hammer: chain lightning to 3 enemies).
import { SETS } from '../../data/sets.js';
import { registerWeapon } from '../../data/registry.js';
import * as C from '../../sim/combat.js';

SETS.sapper = {
  name: "Sapper's Gear", short: 'Sapper', home: 'Biome 4 boss', ramp: 'O',
  pieces: {
    helm: { name: 'Sapper Hardhat', stat: 'eliteBomb', v: 0.5, desc: 'Bomb when an elite dies' },
    chest: { name: 'Blast Vest', stat: 'dr', v: 0.12, desc: '+12% armor' },
    gloves: { name: 'Demo Gauntlets', stat: 'heavyPct', v: 0.15, desc: 'Hammer and axe +15%' },
    boots: { name: 'Fuse Boots', stat: 'trapHalf', v: 0.5, desc: 'Traps and bombs deal half' },
  },
  two: { name: 'Pocket Charge', desc: 'Every 10th hit throws a bomb (150% D, area)', flag: 'sapbomb' },
  full: { name: 'Demolition', desc: 'Bombs chain-explode and break rock and shields instantly. Piece powers x2.', flag: 'demolition' },
};

registerWeapon('mjolnir', {
  name: 'Mjolnir', cd: 2.8, mult: 3.3, trait: 'Chain lightning to 3 enemies', stun: 0.6, pierce: true, breaksWall: true, unique: true,
  onHit(G, e, scale) {
    const others = C.fighters(G).filter(x => x !== e).slice(0, 3);
    let from = e;
    for (const t of others) { G.emit('arc', { from: from.uid, to: t.uid }); C.dealDamage(G, t, G.st.D * 0.5 * scale, { kind: 'chain' }); from = t; }
  },
});
