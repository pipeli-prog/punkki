// Biome 8 (Void Rift) enemies, mini-boss and boss. V52 mechanics, fixed: capped summons, telegraphed, hazards in the sim.
import { ABYSS } from '../../data/biomes.js';
import * as C from '../../sim/combat.js';
import { reg, foes, others, tick, special, ready, count, harm, chill, hpFrac, swapPos, addHazard, heal } from '../bkit/sim.js';

reg({
  // Alien: every 10 s a visible REARRANGE shuffles everyone's position (harmless, but your target moves).
  alien: { entrance: 'drop', enterDur: 0.8, name: 'Alien', sprite: 'alien', hp: 3.0, atk: 0, interval: 99, flying: true, tip: 'Shuffles the whole room.',
    ai(G, e, dt) {
      tick(e, 'shuffle', dt, 10, () => {
        if (!ready(e)) return false;
        special(G, e, { name: 'REARRANGE', windup: 1.4, fx(G2, e2) {
          const f = foes(G2).filter(x => !x.hidden);
          const pos = f.map(x => [x.x, x.y]).sort(() => G2.rng() - 0.5);
          f.forEach((x, i) => { x.x = pos[i][0]; x.y = pos[i][1]; x.flip = x.x > 0.55; });
          G2.emit('shuffle', {});
        } });
      }, 5);
    } },
  // Invader: falling marker every 3.6 s (max 2 alive). Tap it to shoot it down or it lands for 7% max HP (blockable).
  invader: { entrance: 'drop', enterDur: 0.7, name: 'Invader', sprite: 'invader', hp: 2.8, atk: 0, interval: 99, flying: true, tip: 'Shoot the falling markers.',
    ai(G, e, dt) {
      tick(e, 'drop', dt, 3.6, () => {
        if (e.st.stun > 0 || e.st.freeze > 0) return false;
        if (G.hazards?.filter(h => h.src === e.uid).length >= 2) return false;
        addHazard(G, { type: 'invbomb', x: 0.12 + G.rng.range(0, 0.76), y: 0.4 + G.rng.range(0, 0.5), t: 2.4, tap: 1, src: e.uid, dmg: G.st.maxHp * 0.07, name: null });
      }, 2);
    } },
  // DNA: on death it spawns ONE random enemy (never another DNA, never when 5+ foes stand): capped chain.
  dna: { entrance: 'flicker', enterDur: 0.6, name: 'DNA', sprite: 'dna', hp: 2.4, atk: 1.0, interval: 3.0, tip: 'Spawns a random foe when it dies.',
    onDeath(G, e) {
      if (e.spawnChild || foes(G).length >= 5) return;
      const id = G.rng.pick(['invader', 'genie', 'alien', 'void']);
      const c = C.spawnEnemy(G, id, { at: [e.x, e.y], delay: 0.4, noReward: true });
      c.spawnChild = true;
      G.emit('dnaSpawn', { x: e.x, y: e.y });
    } },
  // Genie: swaps places with a random enemy every 3 s, after a short visible puff.
  genie: { entrance: 'flicker', enterDur: 0.65, name: 'Genie', sprite: 'genie', hp: 3.6, atk: 1.9, interval: 2.8, tip: 'Swaps places with others.',
    ai(G, e, dt) {
      tick(e, 'swap', dt, 3.4, () => {
        if (!ready(e)) return false;
        const o = others(G, e);
        if (!o.length) return false;
        special(G, e, { name: 'SWAP', windup: 0.55, fx(G2, e2) { const t = others(G2, e2); if (t.length) { const x = G2.rng.pick(t); swapPos(e2, x); G2.emit('swap', { a: e2.uid, b: x.uid }); } } });
      }, 2.5);
    } },
  // Curse (tap-kill, 10 taps): blocks weapon, shield and skills for 6 s at a time, then rests 4 s.
  curse: { entrance: 'flicker', enterDur: 0.7, name: 'Curse', sprite: 'curse', object: true, taps: 10, xp: 1.2, gold: 1.2, tip: 'Blocks weapon, shield and skills. Tap it away.',
    onTapKill(G) { G.p.lockWeapon = G.p.lockSkills = G.p.lockBlock = 0; },
    ai(G, e, dt) {
      e.cs = (e.cs ?? -1.5) + dt;
      if (e.cs < 0) return;
      if (e.cs > 6) { e.cs = -4; return; }
      const p = G.p;
      p.lockWeapon = Math.max(p.lockWeapon || 0, 0.25); p.lockSkills = Math.max(p.lockSkills || 0, 0.25); p.lockBlock = Math.max(p.lockBlock || 0, 0.25);
      e.cursing = true;
    } },
  // Enchanter (tap-kill, 10 taps): while alive everyone attacks 50% faster.
  enchanter: { entrance: 'flicker', enterDur: 0.7, name: 'Enchanter', sprite: 'enchanter', object: true, taps: 10, xp: 1.2, gold: 1.2, tip: 'Hastes every enemy. Tap it away.',
    ai(G, e) { for (const x of others(G, e)) { x.hasteUntil = G.time + 0.15; x.hasteMult = 1.5; } } },
  // Void: slow aura. While it lives your weapon and skills recharge 40% slower.
  void: { entrance: 'flicker', enterDur: 0.8, name: 'Void', sprite: 'voidorb', hp: 3.0, atk: 0.9, interval: 3.4, flying: true, tip: 'Slows your recharge. Pop it.',
    ai(G, e) { G.slowUntil = G.time + 0.15; G.slowF = 0.6; } },

  // Mini-boss: Colossus. STONE SKIN (visible wind-up, then 3 s immune) every 11 s. Hit it between the shells.
  colossus: { entrance: 'bossdrop', name: 'Colossus', title: 'THE LIVING MOUNTAIN', sprite: 'colossus', mini: true, hp: 38, atk: 1.6, interval: 3.4,
    heavy: { name: 'GROUND POUND', every: 3, windup: 1.5, mult: 2.6 },
    phases: [{ at: 0.5, name: 'CRACKS SPREAD', interval: 0.85 }],
    tip: 'Stone skin shrugs everything off. Strike between shells.',
    onDamage(G, e, dmg, o) { if (e.stoneT > G.time && o.kind !== 'burn' && o.kind !== 'poison') { e.immuneWhy = 'STONE SKIN'; return 0; } return dmg; },
    ai(G, e, dt) {
      tick(e, 'stone', dt, 11, () => { if (!ready(e)) return false; special(G, e, { name: 'STONE SKIN', windup: 1.0, fx(G2, e2) { e2.stoneT = G2.time + 3; G2.emit('stoneskin', { uid: e2.uid }); } }); }, 6);
    } },
  // Boss: Singularity Core. It cannot be hit: tap the lit corner NODE (10 nodes = dead). Bolt waves are shot down with a tap.
  // Capped: <= 2 Sentinels, one blast per 16 s (blockable, parryable; chills skills 3 s unless blocked).
  singularitycore: { entrance: 'bossdrop', name: 'Singularity Core', title: 'THE END OF ALL THINGS', sprite: 'core', boss: true, hp: 30, atk: 1.7, interval: 3.0, noReward: false,
    phases: [{ at: 0.66, name: 'COLLAPSE' }, { at: 0.33, name: 'EVENT HORIZON', interval: 0.8 }],
    tip: 'Untouchable. Tap the glowing corner node.',
    onDamage(G, e, dmg, o) { if (o.kind === 'core') return e.hpMax * 0.1 + 1; e.immuneWhy = 'TAP THE NODE'; return 0; },
    onDeath(G, e) { ABYSS.dropCore(G, e); },
    ai(G, e, dt) {
      const fast = e.phase >= 2;
      e.nodeT = (e.nodeT ?? 3) - dt;
      if (!G.hazards?.some(h => h.type === 'corenode') && e.nodeT <= 0) {
        e.nodeT = 99;
        const corner = G.rng.pick([[0.1, 0.34], [0.9, 0.34], [0.1, 0.85], [0.9, 0.85]]);
        addHazard(G, { type: 'corenode', x: corner[0], y: corner[1], t: 7, tap: 1, src: e.uid, label: false,
          onDefuse(G2, h, core) {
            if (!core || core.dead) return;
            C.dealDamage(G2, core, core.hpMax * 0.1 + 1, { kind: 'core', breaks: true });
            C.healPlayer(G2, G2.st.maxHp * 0.04);
            if (count(G2, 'coresentinel') < 2) C.spawnEnemy(G2, 'coresentinel', { minion: true, noReward: true, delay: 0.5, pref: [h.x > 0.5 ? 0.7 : 0.3, 0.8] });
            core.nodeT = 4.8; G2.emit('coreHit', { uid: core.uid, x: h.x, y: h.y });
          },
          onLand(G2, h, core) { if (core) core.nodeT = 2.5; if (core && !core.dead && count(G2, 'coresentinel') < 2) C.spawnEnemy(G2, 'coresentinel', { minion: true, noReward: true, delay: 0.5, pref: [0.5, 0.85] }); } });
      }
      tick(e, 'bolts', dt, fast ? 7 : 9, () => {
        if (G.hazards?.some(h => h.type === 'bolt')) return false;
        for (let i = 0; i < 5; i++) addHazard(G, { type: 'bolt', x: 0.1 + 0.8 * (i + 0.5) / 5, y: 0.45 + G.rng.range(-0.1, 0.4), t: 1.7 + i * 0.22, tap: 1, src: e.uid, dmg: e.atk * 0.4, name: i === 0 ? 'BOLT WAVE' : null });
      }, 4);
      tick(e, 'blast', dt, fast ? 13 : 16, () => {
        if (!ready(e)) return false;
        special(G, e, { name: 'SINGULARITY BLAST', windup: 2.2, mult: 3.2, heavy: true, unblockable: false, fx(G2) { if (!G2.p.holding) chill(G2, { weapon: 2, skills: 3 }); } });
      }, 9);
    } },
  coresentinel: { entrance: 'drop', enterDur: 0.5, name: 'Core Sentinel', sprite: 'sentinel', hp: 0.9, atk: 0.55, interval: 2.2, xp: 0.4, gold: 0.4, noLoot: true,
    heavy: { name: 'SENTINEL SMASH', every: 3, windup: 1.2, mult: 3.0 },
    tip: 'Shields itself. Pierce or pop it.',
    ai(G, e, dt) { tick(e, 'shield', dt, 5, () => { if (!e.st.bubble) { e.st.bubble = 1; G.emit('bubble', { uid: e.uid }); } }, 2); } },
});
