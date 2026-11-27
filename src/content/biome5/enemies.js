// Biome 5 (Frozen Depths) enemies, mini-boss and boss. V52 mechanics, fixed: telegraphed, counterable, capped.
import { SCALE } from '../../data/balance.js';
import * as C from '../../sim/combat.js';
import { reg, foes, others, tick, special, ready, count, harm, chill, hpFrac, rpos } from '../bkit/sim.js';

reg({
  // Death wipes your cooldowns: now telegraphed (glows icy under 30% HP) and capped (skills >= 40% of base, shield broken 2 s)
  yeti: { entrance: 'thud', enterDur: 0.8, name: 'Yeti', sprite: 'yeti', hp: 3.4, atk: 1.5, interval: 3.8, xp: 1.2, gold: 1.2,
    tip: 'Under 30% HP it glows: killing it chills your cooldowns.',
    ai(G, e) { if (!e.primed && hpFrac(e) < 0.3) { e.primed = true; G.emit('prime', { uid: e.uid, text: 'DEATH CHILL' }); } },
    onDeath(G, e) {
      if (!e.primed) return;
      const p = G.p;
      for (let i = 0; i < 4; i++) if (G.profile.skills[i]) p.skillCd[i] = Math.max(p.skillCd[i], C.skillCd(G, G.profile.skills[i]) * 0.4);
      p.cdLeft = Math.max(p.cdLeft, 1); p.lockBlock = Math.max(p.lockBlock || 0, 2); p.charges = Math.min(p.charges, 1);
      G.emit('yetiDeath', { uid: e.uid, x: e.x, y: e.y });
    } },
  // Fog: a drifting cloud over the field while it lives. Visual only: bars and wind-ups stay readable.
  lumiukko: { entrance: 'drop', enterDur: 0.7, name: 'Lumiukko', sprite: 'lumiukko', hp: 2.2, atk: 0.55, interval: 3.4, fog: true, tip: 'Its fog hides the field. Pop it.',
    ai(G, e) { G.fogUntil = G.time + 0.2; } },
  assassin: { entrance: 'flicker', enterDur: 0.55, name: 'Assassin', sprite: 'assassin', hp: 1.0, atk: 2.4, interval: 2.2, xp: 1.1,
    tip: 'Vanishes, then strikes from a new spot.',
    ai(G, e, dt) {
      if (e.vanish > 0) { e.vanish -= dt; if (e.vanish <= 0) { e.untargetable = false; e.vanishFlash = G.time; G.emit('appear', { uid: e.uid }); } return; }
      tick(e, 'vanish', dt, 5.5, () => {
        if (!ready(e)) return false;
        special(G, e, { name: 'VANISH', windup: 0.5, unblockable: true, fx(G2, e2) { e2.untargetable = true; e2.vanish = 1.0; [e2.x, e2.y] = rpos(G2); e2.timer = Math.min(e2.timer, 0.7); G2.emit('vanish', { uid: e2.uid }); } });
      }, 3);
    } },
  // Totem (tap-kill): 10 taps. While alive foes hit 25% harder and take 20% less, you deal 25% less.
  totem: { entrance: 'thud', enterDur: 0.6, name: 'Totem', sprite: 'totem', object: true, taps: 10, noBars: false, playerDmgMult: 0.8, xp: 0.6, gold: 0.6,
    tip: 'Tap it to pieces: its aura empowers the others.',
    ai(G, e) { for (const x of others(G, e)) { x.buffUntil = G.time + 0.15; x.buffMult = 1.25; x.auraUntil = G.time + 0.15; x.auraMult = 0.8; } } },
  // Shaman: heals the most hurt ally 15% after a visible chant (interrupt it). Max 6 heals each.
  shaman: { entrance: 'flicker', enterDur: 0.65, name: 'Shaman', sprite: 'shaman', hp: 1.6, atk: 0.8, interval: 3.4, tip: 'Chants to heal allies. Stun the chant.',
    ai(G, e, dt) {
      tick(e, 'chant', dt, 4.2, () => {
        if (!ready(e) || (e.heals || 0) >= 6) return false;
        if (!others(G, e).some(x => hpFrac(x) < 0.85)) return false;
        special(G, e, { name: 'MENDING CHANT', windup: 1.2, unblockable: true, fx(G2, e2) {
          const t = others(G2, e2).sort((a, b) => hpFrac(a) - hpFrac(b))[0];
          if (t) { t.hp = Math.min(t.hpMax, t.hp + t.hpMax * 0.15); e2.heals = (e2.heals || 0) + 1; G2.emit('healfx', { uid: t.uid, from: e2.uid }); }
        } });
      }, 3);
    } },
  // Thunder Cloud: telegraphed bolt (blockable). If it lands you lose 2.5 s on weapon and skills, never a full wipe, once per 6 s.
  thundercloud: { entrance: 'swoop', enterDur: 0.8, name: 'Thunder Cloud', sprite: 'thundercloud', hp: 2.4, atk: 0.9, interval: 4.0, flying: true,
    tip: 'Bolts lag your skills. Block the bolt.',
    ai(G, e, dt) {
      tick(e, 'bolt', dt, 6, () => {
        if (!ready(e)) return false;
        special(G, e, { name: 'LIGHTNING', windup: 1.5, mult: 1.2, unblockable: false, cost: 1, fx(G2) { if (!G2.p.holding) chill(G2, { weapon: 2.5, skills: 2.5 }); } });
      }, 3.5);
    } },
  icecrystal: { name: 'Ice Crystal', sprite: 'icecrystal', object: true, taps: 2, noLoot: true, xp: 0, gold: 0, fuse: 0, tip: 'Shatter it.' },

  // Mini-boss: Frost Wraith. Chill = your recharge is 33% slower while ice crystals stand. Shatter them (2 taps each).
  frostwraith: { entrance: 'bossdrop', name: 'Frost Wraith', title: 'THE COLD THAT WALKS', sprite: 'frostwraith', mini: true, hp: 33, atk: 1.35, interval: 3.1,
    heavy: { name: 'FROST NOVA', every: 3, windup: 1.5, mult: 2.6 },
    phases: [{ at: 0.5, name: 'DEEP FREEZE', interval: 0.85 }],
    tip: 'Shatter the crystals to lift the chill. Parry the nova.',
    ai(G, e, dt) {
      const cr = G.enemies.filter(x => !x.dead && x.id === 'icecrystal').length;
      if (cr) { G.slowUntil = G.time + 0.15; G.slowF = 0.67; }
      tick(e, 'crystal', dt, e.phase ? 8 : 11, () => {
        if (count(G, 'icecrystal') >= 2) return false;
        const [x, y] = rpos(G);
        C.spawnEnemy(G, 'icecrystal', { at: [x, Math.max(0.55, y)], noReward: true });
        G.emit('summon', { uid: e.uid, n: 1 });
      }, 4);
    } },
  // Boss: Giant Bat. FIXED flight: it takes off at 75/50/25% HP (never on a timer), is untargetable only while its
  // brood lives (max 6 s), then ALWAYS lands with a telegraphed dive.
  giantbat: { entrance: 'bossdrop', name: 'Giant Bat', title: 'LORD OF THE DARK', sprite: 'giantbat', boss: true, hp: 40, atk: 1.5, interval: 3.0, flying: true,
    heavy: { name: 'DIVE BOMB', every: 3, windup: 1.5, mult: 2.8 },
    phases: [{ at: 0.75, name: 'TAKES FLIGHT', fly: true }, { at: 0.5, name: 'BROOD CALL', fly: true, interval: 0.85 }, { at: 0.25, name: 'FRENZY', fly: true, interval: 0.8 }],
    tip: 'It flies off and calls bats. Clear them: it must land.',
    ai(G, e, dt) {
      if (e.phase > (e.flownPhase || 0)) {
        e.flownPhase = e.phase; e.flight = 6; e.untargetable = true;
        for (let i = 0; i < 3; i++) C.spawnEnemy(G, 'batling', { minion: true, delay: 0.6 + i * 0.2, pref: [0.25 + i * 0.25, 0.7], noReward: true });
        G.emit('flyoff', { uid: e.uid });
      }
      if (e.flight > 0) {
        e.flight -= dt; e.timer = Math.max(e.timer, 0.8); if (e.state === 'windup') e.state = 'idle';
        const bats = G.enemies.filter(x => !x.dead && x.id === 'batling').length;
        if (e.flight <= 0 || !bats) {
          e.flight = 0; e.untargetable = false; e.state = 'idle'; e.timer = 0.6; e.attacks = e.def.heavy.every - 1; // lands, next attack is the dive
          G.emit('land', { uid: e.uid });
        }
      }
    } },
  batling: { entrance: 'swoop', enterDur: 0.5, name: 'Bat', sprite: 'batling', hp: 0.45, atk: 0.5, interval: 2.4, flying: true, xp: 0.3, gold: 0.3, noLoot: true },
});
