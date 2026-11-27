// Broodweave (biome 2 boss set, DESIGN §5.4). Icons: biome2/art.js (SET_ICON).
import { SETS } from '../../data/sets.js';
import { registerWeapon } from '../../data/registry.js';
import { dealDamage } from '../../sim/combat.js';

SETS.broodweave = {
  name: 'Broodweave', short: 'Broodweave', home: 'Biome 2 boss', ramp: 'V',
  pieces: {
    helm: { name: 'Weaver Hood', stat: 'poisonChance', v: 0.30, desc: 'Poison on hit +30%' },
    chest: { name: 'Silk Cuirass', stat: 'dr', v: 0.08, desc: '-8% damage taken' },
    gloves: { name: 'Venom Mitts', stat: 'vsPoisoned', v: 0.15, desc: '+15% vs poisoned' },
    boots: { name: 'Web Treaders', stat: 'slow', v: 0.10, desc: 'Webs slow attackers 10%' },
  },
  two: { name: 'Spreading Venom', desc: 'Poison spreads to the others when a poisoned enemy dies', flag: 'poisonspread' },
  full: { name: 'Brood Queen', desc: 'Enemies at 10 poison stacks burst into baby spiders that bite others. Piece powers x2.', flag: 'broodqueen' },
};

// Unique weapon dropped by the Broodmother (legendary+). Katana: a dagger whose every 4th hit strikes three times.
registerWeapon('katana', {
  name: 'Katana', cd: 0.7, mult: 0.8, trait: 'Every 4th hit strikes 3x', crit: 0.15, unique: true,
  onHit(G, e, scale, depth, hits) {
    if (hits % 4 !== 0 || depth > 0) return;
    for (let i = 1; i <= 2; i++) G.after(0.07 * i, () => { if (!e.dead) { G.emit('katana', { uid: e.uid, i }); dealDamage(G, e, G.st.D * 0.8 * scale, { kind: 'hit', weapon: true }); } });
  },
});
