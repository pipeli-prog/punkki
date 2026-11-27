// Rift / Abyss bosses A: Cursed Obelisk, Starlight Owl, Phantom King, Beehive, Orb Man, Slime Matriarch.
// V52 mechanics, fixed: every special is telegraphed, counterable, capped, and lives in the simulation.
import { registerEnemies } from '../../data/enemies.js';
import { registerRiftBoss } from '../../data/registry.js';
import * as C from '../../sim/combat.js';
import { hazard, spawnHazard, summon, count, harm, setTag, foes, charge, stepSpecial } from '../common-a/sim.js';
import { tune } from '../common-a/sim.js';

const RS = [[0.2, 0.66], [0.8, 0.7], [0.5, 0.92], [0.28, 0.9], [0.72, 0.92]];
const pickSpot = (G, list = RS) => G.rng.pick(list);

registerEnemies({
  // ---- Cursed Obelisk: a 5 s charge you can disrupt by breaking its runes
  obelisk: { entrance: 'bossdrop', name: 'Cursed Obelisk', title: 'THE SILENT CURSE', sprite: 'obelisk', boss: true, hp: 38, atk: 1.7, interval: 4.2,
    heavy: { name: 'CURSED BOLT', every: 3, windup: 1.7, mult: 2.8 },
    phases: [{ at: 0.66, name: 'AWAKENED', interval: 0.9 }, { at: 0.33, name: 'OVERCHARGE', interval: 0.85 }],
    tip: 'Break the runes before the beam fires, or parry the beam.',
    ai(G, e, dt) {
      e.beamT = (e.beamT ?? 7) - dt;
      if (!e.special && e.beamT <= 0) {
        e.beamT = e.phase >= 2 ? 11 : 14;
        const n = e.phase >= 1 ? 4 : 3;
        for (let i = 0; i < n; i++) spawnHazard(G, 'rune', [0.14 + (0.72 / (n - 1)) * i, i % 2 ? 0.9 : 0.72]).owner = e.uid;
        charge(G, e, 'OBELISK BEAM', 5.2, (G2, b) => {
          const left = G2.enemies.filter(x => !x.dead && x.id === 'rune');
          const frac = left.length / n;
          for (const r of left) { r.dead = true; G2.emit('kill', { uid: r.uid, e: r, object: true, poof: true }); }
          G2.emit('beam', { uid: b.uid, frac });
          if (frac > 0) C.hurtPlayer(G2, b, b.atk * 4 * frac, { name: 'OBELISK BEAM', mult: 4, cost: 2, windup: 0, heavy: true });
        }, 'V');
      }
      stepSpecial(G, e, dt);
      setTag(e, e.special ? `RUNES LEFT: ${count(G, 'rune')}` : '', '#d89aff');
    } },
  rune: hazard({ name: 'Rune', sprite: 'rune', col: 'V', taps: 2, fuse: 99, tip: 'Each broken rune weakens the beam.', objStep() {} }),

  // ---- Starlight Owl: nightfall with a spotlight; falling stars
  owl: { entrance: 'bossdrop', name: 'Starlight Owl', title: 'WATCHER OF THE NIGHT', sprite: 'owl', boss: true, hp: 34, atk: 1.55, interval: 3.4, flying: true,
    heavy: { name: 'TALON DIVE', every: 3, windup: 1.6, mult: 2.8 },
    phases: [{ at: 0.66, name: 'MOONLESS' }, { at: 0.33, name: 'STARFALL', interval: 0.85 }],
    tip: 'Follow the glow in the dark. Tap the falling stars.',
    ai(G, e, dt) {
      e.nightT = (e.nightT ?? 6) - dt;
      if (e.night > 0) {
        e.night -= dt; e.hopT = (e.hopT ?? 2.2) - dt;
        if (e.hopT <= 0) { e.hopT = 2.2; const s = pickSpot(G, [[0.25, 0.5], [0.75, 0.5], [0.5, 0.35], [0.3, 0.7], [0.7, 0.72]]); e.tx = s[0]; e.ty = s[1]; G.emit('owlblink', { uid: e.uid }); }
        if (e.night <= 0) G.emit('dawn', {});
        setTag(e, 'NIGHTFALL: FOLLOW THE GLOW', '#d89aff');
      } else if (!e.special && e.nightT <= 0) {
        e.nightT = e.phase >= 1 ? 13 : 16;
        charge(G, e, 'NIGHTFALL', 1.2, (G2, b) => { b.night = 6; b.hopT = 0.1; G2.emit('nightfall', {}); }, 'B');
      } else setTag(e, '', '');
      if (e.tx != null) { e.x += (e.tx - e.x) * Math.min(1, dt * 6); e.y += (e.ty - e.y) * Math.min(1, dt * 6); }
      if (e.phase >= 2) {
        e.starT = (e.starT ?? 4) - dt;
        if (e.starT <= 0) { e.starT = 6; if (count(G, 'star') < 2) spawnHazard(G, 'star', pickSpot(G)); }
      }
      stepSpecial(G, e, dt);
    } },
  star: hazard({ name: 'Falling Star', sprite: 'star', col: 'G', taps: 1, fuse: 2.6, tip: 'Tap it away!',
    boom(G, e) { harm(G, e, 0.09, { name: 'STARFALL', unblockable: false }); } }),

  // ---- Phantom King: phases in and out; summons capped
  phantomking: { entrance: 'bossdrop', name: 'Phantom King', title: 'LORD OF WHISPERS', sprite: 'phantomking', boss: true, hp: 40, atk: 1.7, interval: 3.0,
    heavy: { name: 'ROYAL CURSE', every: 4, windup: 1.7, mult: 3.0 },
    phases: [{ at: 0.66, name: 'COURT OF GHOSTS' }, { at: 0.33, name: 'DEAD OF NIGHT', interval: 0.82 }],
    tip: 'He fades out: hit him only while solid. Banshees first.',
    ai(G, e, dt) {
      e.fadeT = (e.fadeT ?? 6) - dt;
      if (e.ghostT > 0) { e.ghostT -= dt; e.vis = 0.3 + 0.1 * Math.sin(G.time * 12); if (e.ghostT <= 0) { e.vis = 1; G.emit('unphase', { uid: e.uid }); } }
      else if (e.fadeT <= 0 && !(e.state === 'windup')) { e.fadeT = e.phase >= 2 ? 6 : 8; e.ghostT = 2.0; e.immuneWhy = 'PHASED'; G.emit('ghostfade', { uid: e.uid }); }
      if (e.phase >= 1) { e.sumT = (e.sumT ?? 5) - dt; if (e.sumT <= 0) { e.sumT = 14; const id = G.rng.pick(['banshee', 'skelminion']); if (C.fighters(G).filter(x => x.minion).length < 3) { C.spawnEnemy(G, id, { minion: true, delay: 0.6, pref: [G.rng.pick([0.2, 0.8]), 0.75] }); G.emit('summon', { uid: e.uid, n: 1 }); } } }
      setTag(e, e.ghostT > 0 ? 'PHASED: WAIT!' : '', '#d89aff');
    },
    onDamage(G, e) { if (e.ghostT > 0) { e.immuneWhy = 'PHASED'; return 0; } } },

  // ---- Beehive: stationary, weak hits, bees that dive; hearts to heal
  beehive: { entrance: 'bossdrop', name: 'Beehive', title: 'THE BUZZING DREAD', sprite: 'beehive', boss: true, hp: 44, atk: 0.9, interval: 1.9,
    kind: { name: 'STING' },
    phases: [{ at: 0.75, name: 'SWARM I' }, { at: 0.5, name: 'SWARM II' }, { at: 0.25, name: 'SWARM III' }],
    tip: 'Pop bees when they dive. Honey hearts heal you.',
    ai(G, e, dt) {
      e.beeT = (e.beeT ?? 5) - dt;
      if (e.beeT <= 0) { e.beeT = 6.5; if (summon(G, 'bee', 1, 4, [[0.25, 0.6], [0.75, 0.62]])) G.emit('summon', { uid: e.uid, n: 1 }); }
      e.swarm ??= 0;
      if (e.phase > e.swarm) { e.swarm = e.phase; summon(G, 'bee', 3, 6, [[0.2, 0.6], [0.8, 0.62], [0.5, 0.8]]); if (count(G, 'honeyheart') < 1) spawnHazard(G, 'honeyheart', pickSpot(G)); }
      const n = count(G, 'bee');
      setTag(e, n ? `BEES: ${n}` : '', '#ffe58a');
    } },
  honeyheart: hazard({ name: 'Honey Heart', sprite: 'honeyheart', col: 'G', taps: 1, fuse: 7, tip: 'Tap: heal 12%.',
    boom() {}, defuse(G) { C.healPlayer(G, G.st.maxHp * 0.12); } }),

  // ---- Orb Man: colour-coded potions
  orbman: { entrance: 'bossdrop', name: 'Orb Man', title: 'THE MAD ALCHEMIST', sprite: 'orbman', boss: true, hp: 36, atk: 1.5, interval: 3.4,
    heavy: { name: 'CATALYST', every: 3, windup: 1.6, mult: 2.7 },
    phases: [{ at: 0.66, name: 'DOUBLE BREW' }, { at: 0.33, name: 'VOLATILE', interval: 0.85 }],
    tip: 'Tap potions before they pop: green poisons, blue freezes you, red heals him.',
    ai(G, e, dt) {
      e.potT = (e.potT ?? 3.5) - dt;
      if (e.potT <= 0) {
        e.potT = e.phase >= 1 ? 3.6 : 4.8;
        if (count(G, 'potion') + count(G, 'potionb') + count(G, 'potionr') < (e.phase >= 1 ? 3 : 2)) spawnHazard(G, G.rng.pick(['potion', 'potionb', 'potionr']), pickSpot(G));
      }
      const n = count(G, 'potion') + count(G, 'potionb') + count(G, 'potionr');
      setTag(e, n ? 'TAP THE POTIONS!' : '', '#8fd0ff');
    } },
  potion: hazard({ name: 'Toxic Potion', sprite: 'potion', col: 'T', taps: 1, fuse: 3.4, tip: 'Poison!',
    boom(G) { const p = G.p; p.poison = Math.min(5, p.poison + 3); p.poisonT = 5; G.emit('toast', { icon: 'skull', text: 'POISONED!', pri: 2 }); } }),
  potionb: hazard({ name: 'Frost Potion', sprite: 'potionb', col: 'B', taps: 1, fuse: 3.4, tip: 'Freezes your cooldowns.',
    boom(G) { const p = G.p; p.cdLeft += 1.6; for (let i = 0; i < 4; i++) p.skillCd[i] += 1.6; G.emit('toast', { icon: 'snow', text: 'FROZEN COOLDOWNS', pri: 2 }); } }),
  potionr: hazard({ name: 'Brew Potion', sprite: 'potionr', col: 'R', taps: 1, fuse: 3.4, tip: 'Heals the Orb Man.',
    boom(G) { const b = G.enemies.find(x => !x.dead && x.id === 'orbman'); if (b) { b.hp = Math.min(b.hpMax, b.hp + b.hpMax * 0.06); G.emit('toast', { icon: 'heart', text: 'ORB MAN HEALS', pri: 2 }); } } }),

  // ---- Slime Matriarch: sticky goo, splits into three slimes
  matriarch: { entrance: 'bossdrop', name: 'Slime Matriarch', title: 'MOTHER OF OOZE', sprite: 'matriarch', boss: true, hp: 38, atk: 1.7, interval: 3.2,
    heavy: { name: 'BELLY FLOP', every: 3, windup: 1.7, mult: 2.9 },
    phases: [{ at: 0.66, name: 'SPAWNING' }, { at: 0.33, name: 'OOZING', interval: 0.82 }],
    split: { into: 'slime', n: 3 },
    tip: 'Scrub the goo off your weapon. She splits into three on death.',
    ai(G, e, dt) {
      e.gooT = (e.gooT ?? 5) - dt;
      if (e.gooT <= 0) { e.gooT = e.phase >= 2 ? 6 : 8.5; if (count(G, 'goo') < 2) spawnHazard(G, 'goo', pickSpot(G)); }
      e.sp ??= 0;
      if (e.phase > e.sp) { e.sp = e.phase; summon(G, 'slimelet', 3, 6, [[0.22, 0.8], [0.78, 0.82], [0.5, 0.9]]); G.emit('summon', { uid: e.uid, n: 3 }); }
      setTag(e, count(G, 'goo') ? 'SCRUB THE GOO!' : '', '#a8f0b0');
    } },
  goo: hazard({ name: 'Sticky Goo', sprite: 'goo', col: 'T', taps: 2, fuse: 4.2, tip: 'Scrub it before it gums up your weapon.',
    boom(G) { G.p.cdLeft += 1.8; G.emit('toast', { icon: 'lock', text: 'GUMMED UP +1.8s', pri: 2 }); } }),
});

for (const [id, tier] of [['obelisk', 1], ['beehive', 1], ['matriarch', 1], ['owl', 2], ['orbman', 2], ['phantomking', 3]]) registerRiftBoss(id, { tier, pack: 'A' });

tune(['obelisk', 'owl', 'phantomking', 'beehive', 'orbman', 'matriarch']);
