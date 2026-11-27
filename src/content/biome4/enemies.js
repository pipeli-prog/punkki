// Biome 4 (Goblin Mines): enemies, mini-boss and boss. V52 mechanics, fixed. Bombs are real hazard objects.
import { registerEnemies } from '../../data/enemies.js';
import { SCALE } from '../../data/balance.js';
import * as C from '../../sim/combat.js';
import { hazard, spawnHazard, summon, count, harm, setTag, foes, gold } from '../common-a/sim.js';
import { tune } from '../common-a/sim.js';

// Damage from bombs / traps is a % of max HP; Sapper's boots (trapHalf) cut it.
const bombHarm = (G, e, frac) => harm(G, e, frac * (1 - Math.min(0.8, G.st.trapHalf || 0)), { name: 'BOMB' });
const POOL_SUMMON = ['rat', 'wisp', 'spider', 'slime', 'bat'];

registerEnemies({
  goblin: { entrance: 'peek', enterDur: 0.7, name: 'Goblin', sprite: 'minegoblin', hp: 1.2, atk: 1.15, interval: 2.4,
    kind: { name: 'STAB' }, tip: 'Drops a bomb when it dies. Tap the bomb!',
    onDeath(G, e) { spawnHazard(G, 'bomb', [Math.min(0.9, Math.max(0.1, e.x)), Math.min(0.92, e.y + 0.05)]); } },
  clanker: { entrance: 'clank', enterDur: 0.8, name: 'Clanker', sprite: 'clanker', hp: 2.1, atk: 1.35, interval: 2.9,
    kind: { name: 'PUNCH' }, tip: 'Falls apart into an arm and a leg.',
    onDeath(G, e) {
      for (const [id, dx] of [['clankarm', -0.1], ['clankleg', 0.1]]) C.spawnEnemy(G, id, { at: [Math.min(0.9, Math.max(0.1, e.x + dx)), Math.min(0.92, e.y + 0.03)], delay: 0.4, minion: true });
      for (const dx of [-0.18, 0.18]) spawnHazard(G, 'bolt', [Math.min(0.9, Math.max(0.1, e.x + dx)), Math.min(0.94, e.y + 0.08)]);
    } },
  clankarm: { entrance: 'scurry', enterDur: 0.4, name: 'Clanker Arm', sprite: 'clankarm', hp: 0.4, atk: 0.55, interval: 2.2, xp: 0.3, gold: 0.3, noLoot: true },
  clankleg: { entrance: 'scurry', enterDur: 0.4, name: 'Clanker Leg', sprite: 'clankleg', hp: 0.5, atk: 0.4, interval: 1.8, xp: 0.3, gold: 0.3, noLoot: true },
  bolt: hazard({ name: 'Bolt', sprite: 'bolt', col: 'G', taps: 1, fuse: 4, tip: 'Harmless. Tap for scrap.',
    boom() {}, defuse(G) { gold(G, 1.5); } }),
  trap: hazard({ name: 'Trap', sprite: 'trap', col: 'O', taps: 1, fuse: 6, tip: 'Tap to spring it, then defuse the bombs.',
    // tapping springs it now; leaving it springs it at the end. Cleaning all three bombs pays out.
    boom(G, e) { springTrap(G, e); },
    defuse(G, e) { springTrap(G, e); } }),
  bomb: hazard({ name: 'Bomb', sprite: 'bomb', col: 'O', taps: 1, fuse: 3.2, tip: 'Tap to defuse before it blows.',
    boom(G, e) { bombHarm(G, e, 0.10); G.emit('bomb', { x: e.x, y: e.y }); if (e.trap) trapDone(G, e.trap, false); },
    defuse(G, e) { if (e.trap) trapDone(G, e.trap, true); } }),
  trapbomb: hazard({ name: 'Trap Bomb', sprite: 'bomb', col: 'O', taps: 1, fuse: 3.8, tip: 'Defuse all three!',
    boom(G, e) { bombHarm(G, e, 0.08); G.emit('bomb', { x: e.x, y: e.y }); if (e.trap) trapDone(G, e.trap, false); },
    defuse(G, e) { if (e.trap) trapDone(G, e.trap, true); } }),
  magicpot: { entrance: 'thud', enterDur: 0.7, name: 'Magic Pot', sprite: 'magicpot', hp: 3.0, atk: 0, interval: 999,
    tip: 'Spawns monsters (max 3 at once, 5 in total). Smash it.',
    ai(G, e, dt) {
      e.potT = (e.potT ?? 2.5) - dt; e.potN ??= 0;
      if (e.potT > 0 || e.potN >= 5) return;
      e.potT = 5;
      if (G.enemies.filter(x => !x.dead && x.minion && x.pot === e.uid).length >= 3) return;
      const s = C.spawnEnemy(G, G.rng.pick(POOL_SUMMON), { at: [Math.min(0.9, Math.max(0.1, e.x + G.rng.range(-0.2, 0.2))), Math.min(0.92, e.y + 0.1)], minion: true, delay: 0.3 });
      s.pot = e.uid; e.potN++;
      G.emit('potspawn', { uid: e.uid });
    },
    onDeath(G, e) { G.profile.shards += 3 + Math.round(G.d * 0.4); gold(G, 4, e); G.emit('toast', { icon: 'shard', text: 'POT SHARDS!', pri: 2 }); } },
  orc: { entrance: 'march', enterDur: 0.8, name: 'Orc', sprite: 'orc', hp: 3.0, atk: 1.7, interval: 3.3,
    kind: { name: 'SMASH', windup: 1.0 }, tip: 'Hits hard, slowly. Enrages below half HP.',
    ai(G, e) { e.a0 ??= e.atk; if (e.hp < e.hpMax * 0.5 && !e.rage) { e.rage = true; e.atk = e.a0 * 1.4; e.intervalMult = 0.85; G.emit('enrage', { uid: e.uid }); } } },
  joker: { object: true, noBars: true, entrance: 'peek', enterDur: 0.9, name: 'Joker', sprite: 'joker', col: 'V', timerBar: true, taps: 1, fuse: 6.5,
    tip: 'One tap! Wildcard: a monster, XP or gold.',
    objStep(G, e, dt) { e.fuse -= dt; e.x = 0.5 + Math.sin((G.time - e.born) * 1.4 + e.uid) * 0.34; e.y = 0.62 + Math.sin((G.time - e.born) * 2.3) * 0.18; if (e.fuse <= 0 && !e.dead) { e.dead = true; G.emit('flee', { uid: e.uid, e }); } },
    onTapKill(G, e) {
      const r = G.rng();
      G.emit('joker', { uid: e.uid, x: e.x, y: e.y, roll: r < 0.34 ? 'foe' : r < 0.67 ? 'xp' : 'gold' });
      if (r < 0.34) { const id = G.rng.pick(['goblin', 'orc', 'clanker']); C.spawnEnemy(G, id, { at: [e.x, e.y], delay: 0.5 }); }
      else if (r < 0.67) G.gainXp(SCALE.enemyXp(G.d) * 8);
      else gold(G, 10, e);
    } },

  saboteur: { entrance: 'bossdrop', name: 'Goblin Saboteur', title: 'MASTER OF BOMBS', sprite: 'saboteur', mini: true, hp: 27, atk: 1.4, interval: 3.0,
    heavy: { name: 'DYNAMITE', every: 3, windup: 1.4, mult: 2.7 },
    phases: [{ at: 0.5, name: 'MORE BOOM', interval: 0.88 }],
    tip: 'Tap his bombs. Parry the dynamite.',
    ai(G, e, dt) {
      e.bombT = (e.bombT ?? 4.5) - dt;
      if (e.bombT <= 0) {
        e.bombT = e.phase ? 6 : 8.5;
        if (count(G, 'bomb') < (e.phase ? 2 : 1)) { spawnHazard(G, 'bomb', G.rng.pick([[0.2, 0.7], [0.8, 0.72], [0.35, 0.9], [0.65, 0.9]])); G.emit('summon', { uid: e.uid, n: 1 }); }
      }
      setTag(e, count(G, 'bomb') ? 'TAP THE BOMB!' : '', '#ffd36a');
    } },
  boulder: { entrance: 'bossdrop', name: 'Boulder Sentinel', title: 'GUARDIAN OF THE DEEP', sprite: 'boulder', boss: true, hp: 40, atk: 1.55, interval: 3.6,
    heavy: { name: 'BOULDER SLAM', every: 3, windup: 1.8, mult: 3.0 },
    phases: [{ at: 0.66, name: 'CAVE-IN' }, { at: 0.33, name: 'AVALANCHE', interval: 0.8 }],
    tip: 'Break the rock wall (10 taps, a hammer does it in one) before you can hurt him.',
    ai(G, e, dt) {
      const wall = G.enemies.find(x => !x.dead && x.id === 'rockwall');
      e.wallT = (e.wallT ?? 7) - dt;
      if (!wall && e.wallT <= 0) {
        e.wallT = e.phase >= 2 ? 13 : 17;
        if (!e.special) {
          const { charge } = SPEC;
          charge(G, e, 'ROCK WALL', 1.4, (G2, b) => { spawnRock(G2, b); }, 'S');
        }
      }
      if (e.phase >= 1) {
        e.rockT = (e.rockT ?? 5) - dt;
        if (e.rockT <= 0) { e.rockT = e.phase >= 2 ? 5.5 : 8; if (count(G, 'rock') < 2) spawnHazard(G, 'rock', G.rng.pick([[0.2, 0.62], [0.8, 0.66], [0.5, 0.92], [0.3, 0.9], [0.7, 0.92]])); }
      }
      SPEC.stepSpecial(G, e, dt);
      setTag(e, wall ? 'IMMUNE: BREAK THE WALL!' : '', '#c8c0c0');
    },
    onDamage(G, e) { if (G.enemies.some(x => !x.dead && x.id === 'rockwall')) { e.immuneWhy = 'WALL!'; return 0; } } },
  rockwall: { object: true, noBars: true, name: 'Rock Wall', sprite: 'rockwall', col: 'S', taps: 10, fuse: 999, rock: true,
    tip: 'Tap! Hammers break it in one hit.',
    tapPower(G) { return G.st.wtype === 'hammer' || G.st.wt.breaksWall ? 10 : 1; },
    objStep() {},
    onTapKill(G, e) { G.emit('hazard', { kind: 'defuse', hid: 'rockwall', uid: e.uid, x: e.x, y: e.y }); } },
  rock: hazard({ name: 'Falling Rock', sprite: 'rock', col: 'S', taps: 1, fuse: 2.8, tip: 'Tap it away before it lands!',
    boom(G, e) { harm(G, e, 0.11, { name: 'ROCKFALL', unblockable: false }); G.emit('rockfall', { x: e.x, y: e.y }); } }),
});

import * as SPEC from '../common-a/sim.js';
function spawnRock(G, b) {
  const w = C.spawnEnemy(G, 'rockwall', { at: [0.5, 0.6], noReward: true });
  w.rockOwner = b.uid; w.hazard = true;
  G.emit('hazard', { kind: 'spawn', hid: 'rockwall', uid: w.uid, x: w.x, y: w.y });
}
function springTrap(G, e) {
  if (e.sprung) return; e.sprung = true;
  const t = { n: 3, ok: 0, done: 0 };
  [[0.25, 0.78], [0.75, 0.8], [0.5, 0.9]].forEach(p => { const b = spawnHazard(G, 'trapbomb', p); b.trap = t; });
  G.emit('trapspring', { x: e.x, y: e.y });
}
function trapDone(G, t, ok) {
  t.done++; if (ok) t.ok++;
  if (t.done === t.n && t.ok === t.n) { gold(G, 6); G.profile.shards += 1 + Math.round(G.d * 0.2); G.emit('toast', { icon: 'bolt', text: 'TRAP CLEARED!', pri: 2 }); }
}

tune(['goblin', 'clanker', 'clankarm', 'clankleg', 'magicpot', 'orc', 'saboteur', 'boulder'], { goblin: 1.25, clanker: 1.25, orc: 1.25, magicpot: 1.25, boulder: 0.95 });
