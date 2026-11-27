import { fmt } from '../../data/balance.js';
// Biome 3 (Bone Crypt): enemies, mini-boss and boss. V52 mechanics, fixed. See common-a/sim.js for hazards.
import { registerEnemies } from '../../data/enemies.js';
import { SCALE } from '../../data/balance.js';
import * as C from '../../sim/combat.js';
import { hazard, spawnHazard, summon, count, setTag, foes } from '../common-a/sim.js';
import { tune } from '../common-a/sim.js';

registerEnemies({
  skeleton: { entrance: 'rise', enterDur: 0.8, name: 'Skeleton', sprite: 'skeleton', hp: 1.5, atk: 1.25, interval: 2.8,
    kind: { name: 'SLASH' }, tip: 'Rattles up out of the floor. Block the slash.' },
  skelminion: { entrance: 'rise', enterDur: 0.6, name: 'Bone Guard', sprite: 'skeleton', hp: 0.5, atk: 0.6, interval: 2.6, xp: 0.3, gold: 0.3, noLoot: true },
  zombie: { entrance: 'rise', enterDur: 1.0, name: 'Zombie', sprite: 'zombie', hp: 2.6, atk: 1.5, interval: 3.6,
    tip: 'Regenerates, unless you keep hitting it.',
    ai(G, e, dt) { // V52: 1% per 0.3 s, always. Fixed: 2% max HP/s, but it stops for 2 s after every hit.
      if (G.time - e.hitT > 2 && e.hp < e.hpMax) { e.hp = Math.min(e.hpMax, e.hp + e.hpMax * 0.02 * dt); e.regen = true; } else e.regen = false;
    } },
  crow: { entrance: 'swoop', enterDur: 0.8, name: 'Crow', sprite: 'crow', hp: 1.1, atk: 0.9, interval: 2.4, flying: true,
    tip: 'Steals gold when it bites. Kill it to get double back.',
    onLand(G, e) { // V52: +2% dmg per gem. Fixed: a thief you can punish; the loot is returned x2 on its death
      if ((e.stolen || 0) >= 2 || G.profile.gold < 10) return;
      const n = Math.max(1, Math.floor(G.profile.gold * 0.02));
      G.profile.gold -= n; e.loot = (e.loot || 0) + n; e.stolen = (e.stolen || 0) + 1;
      G.emit('steal', { uid: e.uid, n });
    },
    onDeath(G, e) { if (e.loot) { G.profile.gold += e.loot * 2; if (G.run) G.run.gained.gold += e.loot * 2; G.emit('gold', { n: e.loot * 2, x: e.x, y: e.y, flying: true }); G.emit('stealback', { x: e.x, y: e.y, n: e.loot * 2 }); G.emit('toast', { icon: 'coin', text: `RETURNED X2: +${fmt(e.loot * 2)} GOLD`, pri: 2 }); } } },
  vampire: { entrance: 'rise', enterDur: 1.0, name: 'Vampire', sprite: 'vampire', hp: 2.8, atk: 1.5, interval: 3.9,
    kind: { name: 'BITE' }, tip: 'Heals when it bites. Dies into a bat.',
    onLand(G, e) { e.hp = Math.min(e.hpMax, e.hp + e.hpMax * 0.06); G.emit('drain', { uid: e.uid }); },
    onDeath(G, e) { if (!e.noReward) C.spawnEnemy(G, 'bat', { at: [e.x, e.y], delay: 0.35, noReward: false, hpMult: 0.8 }); G.emit('batburst', { x: e.x, y: e.y }); } },
  banshee: { entrance: 'flicker', enterDur: 0.9, name: 'Banshee', sprite: 'banshee', hp: 1.0, atk: 1.15, interval: 2.9, flying: true, playerDmgMult: 0.7,
    kind: { name: 'SHRIEK', windup: 0.8 }, tip: 'Her wail cuts your damage by 30%. Kill her first.' },
  soul: hazard({ name: 'Soul Jar', sprite: 'jar', col: 'B', taps: 2, fuse: 99, tip: 'Smash the jars to weaken the Lich.',
    objStep() {}, onTapKill(G, e) { G.emit('hazard', { kind: 'defuse', hid: 'soul', uid: e.uid, x: e.x, y: e.y }); } }),

  skeletongang: { entrance: 'bossdrop', name: 'Skeleton Gang', title: 'THE BONE CHOIR', sprite: 'skeletongang', mini: true, hp: 30, atk: 1.0, interval: 1.9,
    heavy: { name: 'BONE BARRAGE', every: 4, windup: 1.3, mult: 2.4 },
    phases: [{ at: 0.5, name: 'RATTLED', interval: 0.85 }],
    tip: 'A guard rises for every 10% he loses (max 3). Parry the barrage.',
    ai(G, e) {
      const lost = Math.floor((1 - e.hp / e.hpMax) * 10 + 1e-6);
      e.bones ??= 0;
      while (e.bones < lost) { e.bones++; summon(G, 'skelminion', 1, 3, [[0.2 + 0.3 * (e.bones % 3), 0.82]]); G.emit('summon', { uid: e.uid, n: 1 }); }
      const n = count(G, 'skelminion');
      setTag(e, n ? `BONE GUARDS: ${n}` : '', '#c8c0c0');
    } },
  lich: { entrance: 'bossdrop', name: 'Lich', title: 'LORD OF THE UNDEAD', sprite: 'lich', boss: true, hp: 38, atk: 1.6, interval: 3.4,
    heavy: { name: 'SOUL BOLT', every: 3, windup: 1.6, mult: 2.8 },
    phases: [{ at: 0.66, name: 'RAISE DEAD', interval: 0.9 }, { at: 0.33, name: 'DEATH SPIRAL', interval: 0.85 }],
    tip: 'He revives once. Smash his soul jars first.',
    ai(G, e, dt) {
      e.vis = e.reviving > 0 ? 0.4 + 0.15 * Math.sin(G.time * 10) : 1;
      if (e.reviving > 0) {
        e.reviving -= dt; e.timer = 9; e.state = 'idle';
        setTag(e, 'SMASH THE SOUL JARS!', '#8fd0ff');
        if (e.reviving <= 0) lichRevive(G, e);
        return;
      }
      if (e.phase >= 1) {
        e.raiseT = (e.raiseT ?? 4) - dt;
        if (e.raiseT <= 0) { e.raiseT = e.phase >= 2 ? 10 : 13; if (summon(G, 'skelminion', 2, 4, [[0.2, 0.8], [0.8, 0.82]])) G.emit('summon', { uid: e.uid, n: 2 }); }
      }
      setTag(e, e.revived ? 'REVIVED' : '', '#8fd0ff');
    },
    onDamage(G, e, dmg) { if (e.reviving > 0) { e.immuneWhy = 'REVIVING'; return 0; } },
    preDeath(G, e) {
      if (e.revived) return false;
      e.revived = true; e.hp = 1; e.phase = e.def.phases.length; e.reviving = 4.5; e.state = 'idle'; e.timer = 9; e.special = null;
      const spots = [[0.18, 0.7], [0.82, 0.72], [0.5, 0.9]];
      spots.forEach(s => spawnHazard(G, 'soul', s));
      G.emit('lichdie', { uid: e.uid });
      return true;
    } },
});

function lichRevive(G, e) {
  const jars = G.enemies.filter(x => !x.dead && x.id === 'soul');
  const broken = 3 - jars.length;
  for (const j of jars) { j.dead = true; G.emit('kill', { uid: j.uid, e: j, object: true, poof: true }); }
  e.hp = e.hpMax * Math.max(0.15, 0.75 - 0.22 * broken);
  e.atk *= 1.3; e.phase = 0; e.intervalMult = 1; e.timer = 2.2; e.attacks = 0; e.reviving = 0;
  G.emit('revive', { text: 'LICH REVIVES' });
  G.emit('lichrevive', { uid: e.uid, broken });
}

tune(['skeleton', 'skelminion', 'zombie', 'crow', 'vampire', 'banshee', 'skeletongang', 'lich'], { lich: 0.75 });
