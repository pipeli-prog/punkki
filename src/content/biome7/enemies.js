// Biome 7 (Infernal Forge) enemies, mini-boss and boss. V52 mechanics, fixed.
import * as C from '../../sim/combat.js';
import { reg, foes, others, tick, special, ready, count, harm, hpFrac, addHazard, heal } from '../bkit/sim.js';

reg({
  demon: { entrance: 'burst', enterDur: 0.8, name: 'Demon', sprite: 'demon', hp: 2.6, atk: 2.0, interval: 3.2, xp: 1.3, gold: 1.3,
    heavy: { name: 'HELLFIRE', every: 3, windup: 1.4, mult: 2.2 }, tip: 'Hellfire every third attack: block it.' },
  golem: { entrance: 'thud', enterDur: 0.9, name: 'Golem', sprite: 'golem', hp: 3.4, atk: 2.3, interval: 4.6, xp: 1.4, gold: 1.4,
    heavy: { name: 'SEISMIC SLAM', every: 2, windup: 1.6, mult: 2.5 }, tip: 'Slow and brutal. Parry the slam.' },
  // Masks: blue = hittable. 0.8 s warning flash, then red for 2.2 s: invulnerable, attacks twice as fast, reflects (capped 3% max HP).
  masks: { entrance: 'flicker', enterDur: 0.6, name: 'Masks', sprite: 'masks', hp: 2.6, atk: 1.5, interval: 2.8, tip: 'Red mask reflects. Wait for blue.',
    onDamage(G, e, dmg, o) {
      if (e.mode !== 'red') return dmg;
      if (!(e.reflT > G.time) && o.kind !== 'burn' && o.kind !== 'poison') { e.reflT = G.time + 0.5; C.hurtPlayer(G, e, Math.min(dmg * 0.4, G.st.maxHp * 0.03), { name: 'REFLECT', unblockable: true, mult: 1, cost: 1 }); G.emit('reflect', { uid: e.uid }); }
      e.immuneWhy = 'REFLECT';
      return 0;
    },
    ai(G, e, dt) {
      e.mt = (e.mt ?? 3 + G.rng.range(0, 1.5)) - dt;
      if (e.mode === 'red' || e.mode === 'warn' || e.mode === 'blue' || !e.mode) {
        if (!e.mode) e.mode = 'blue';
        if (e.mt <= 0) {
          if (e.mode === 'blue') { e.mode = 'warn'; e.mt = 0.8; G.emit('maskwarn', { uid: e.uid }); }
          else if (e.mode === 'warn') { e.mode = 'red'; e.mt = 2.2; e.intervalMult = 0.5; e.sprite = 'masksred'; G.emit('maskred', { uid: e.uid }); }
          else { e.mode = 'blue'; e.mt = 3; e.intervalMult = 1; e.sprite = 'masks'; }
        }
      }
    } },
  // Matryoshka: respawn FIXED (synchronous split chain, no timers): 3 dolls, each smaller and 50% weaker.
  matryoshka: { entrance: 'drop', enterDur: 0.7, name: 'Matryoshka', sprite: 'matryoshka', hp: 2.0, atk: 1.6, interval: 3.0, split: { into: 'matryoshka2', n: 1 }, tip: 'Splits into a smaller doll, twice.' },
  matryoshka2: { name: 'Matryoshka', sprite: 'matryoshka2', hp: 1.0, atk: 0.8, interval: 2.8, split: { into: 'matryoshka3', n: 1 }, xp: 0.5, gold: 0.5, noLoot: true },
  matryoshka3: { name: 'Matryoshka', sprite: 'matryoshka3', hp: 0.5, atk: 0.4, interval: 2.6, xp: 0.4, gold: 0.4, noLoot: true },
  protector: { entrance: 'flicker', enterDur: 0.6, name: 'Protector', sprite: 'protector', hp: 1.8, atk: 0, interval: 99, tip: 'Wards everyone with shields. Kill or stun it.',
    ai(G, e, dt) {
      tick(e, 'ward', dt, 10, () => {
        if (!ready(e)) return false;
        special(G, e, { name: 'SHIELD WARD', windup: 1.3, fx(G2, e2) { let n = 0; for (const x of others(G2, e2)) if (!x.st.bubble) { x.st.bubble = 1; n++; G2.emit('ward', { uid: x.uid }); } } });
      }, 3);
    } },
  bear: { entrance: 'scurry', enterDur: 0.45, name: 'Possessed Bear', sprite: 'bear', hp: 0.55, atk: 0.2, interval: 0.95, xp: 0.5, gold: 0.5, tip: 'Tiny and frantic.' },

  // Mini-boss: Dragon. Fire breath leaves a burn (poison stacks); at half HP it rains fire (tap the flames).
  dragon: { entrance: 'bossdrop', name: 'Dragon', title: 'WYRM OF THE FORGE', sprite: 'dragon', mini: true, hp: 40, atk: 1.45, interval: 3.2,
    heavy: { name: 'TAIL SLAM', every: 3, windup: 1.4, mult: 2.4 },
    phases: [{ at: 0.5, name: 'FIRE RAIN', interval: 0.85 }],
    tip: 'Fire breath burns. Douse the fire rain.',
    ai(G, e, dt) {
      tick(e, 'breath', dt, 9, () => { if (!ready(e)) return false; special(G, e, { name: 'FIRE BREATH', windup: 1.6, mult: 1.7, heavy: true, poison: 3, unblockable: false }); }, 5);
      if (e.phase >= 1) tick(e, 'rain', dt, 7, () => {
        if (G.hazards?.filter(h => h.type === 'fire').length >= 4) return false;
        for (let i = 0; i < 3; i++) addHazard(G, { type: 'fire', x: 0.15 + G.rng.range(0, 0.7), y: 0.35 + G.rng.range(0, 0.55), t: 2.4 + i * 0.35, tap: 1, src: e.uid, dmg: e.atk * 0.45, name: i ? null : 'FIRE RAIN' });
      }, 2);
    } },
  // Boss: Infernal Warlord. Counters now HIT THE WARLORD: tap a meteor to hurl it back; break the fire shield (4 taps) to
  // reflect it into him. Under 30% HP he enrages (x2 speed).
  warlord: { entrance: 'bossdrop', name: 'Infernal Warlord', title: 'LORD OF THE FORGE', sprite: 'warlord', boss: true, hp: 58, atk: 1.7, interval: 3.2,
    heavy: { name: 'WARLORD SMASH', every: 3, windup: 1.5, mult: 3.0 },
    phases: [{ at: 0.66, name: 'FIRE SHOWER' }, { at: 0.3, name: 'ENRAGED', interval: 0.5 }],
    tip: 'Tap meteors to hurl them back. Break his fire shield.',
    onDamage(G, e, dmg, o) { return e.shield ? dmg * 0.15 : dmg; },
    ai(G, e, dt) {
      if (e.phase >= 1) tick(e, 'shower', dt, e.phase >= 2 ? 8 : 11, () => {
        if (G.hazards?.filter(h => h.type === 'meteor').length >= 3) return false;
        for (let i = 0; i < 4; i++) addHazard(G, {
          type: 'meteor', x: 0.1 + 0.8 * (i + G.rng.range(0, 0.6)) / 4, y: 0.35 + G.rng.range(0, 0.55), t: 2.2 + i * 0.3, tap: 1, src: e.uid, dmg: e.atk * 0.5, name: i === 0 ? 'METEORS' : null,
          onDefuse(G2, h, boss) { if (boss && !boss.dead) { C.dealDamage(G2, boss, G2.st.D * 1.4, { kind: 'skill', breaks: true }); G2.emit('redirect', { uid: boss.uid, x: h.x, y: h.y }); } },
        });
      }, 3);
      tick(e, 'shield', dt, 12.5, () => {
        if (e.shield || !ready(e)) return false;
        e.shield = true; G.emit('say', { uid: e.uid, text: 'FIRE SHIELD' });
        addHazard(G, { type: 'fireshield', x: e.x, y: e.y, t: 5, tap: 4, src: e.uid, dmg: e.atk * 0.8, name: 'FIRE SHIELD', label: false,
          onDefuse(G2, h, boss) { if (boss && !boss.dead) { boss.shield = false; C.dealDamage(G2, boss, G2.st.D * 3.5, { kind: 'skill', breaks: true }); C.stun?.(G2, boss, 1.5); G2.emit('redirect', { uid: boss.uid, x: h.x, y: h.y }); } },
          onLand(G2, h, boss) { if (boss) boss.shield = false; } });
      }, 6);
    } },
});
