// Biome 6 (Sunken Temple) enemies, mini-boss and boss. V52 mechanics, fixed.
import * as C from '../../sim/combat.js';
import { reg, foes, others, tick, special, ready, count, harm, chill, hpFrac, heal } from '../bkit/sim.js';

const releaseHidden = G => { for (const x of G.enemies) if (x.hidden) { x.hidden = false; x.vis = 1; } };

reg({
  // Mermaid (tap-kill, 20 taps): sings for 8 s at a time: the others fade to 6% (their wind-up bars stay visible) and
  // your weapon is silenced (jabs still work). Then she rests 5 s. Pop her to end it.
  mermaid: { entrance: 'peek', enterDur: 0.8, name: 'Mermaid', sprite: 'mermaid', object: true, taps: 20, xp: 1.2, gold: 1.2,
    tip: 'Her song hides the others and silences your weapon. Tap her 20 times.',
    onTapKill(G, e) { releaseHidden(G); },
    onDeath(G, e) { releaseHidden(G); },
    ai(G, e, dt) {
      e.song = (e.song ?? -2) + dt;       // starts after 2 s
      if (e.song < 0) return;
      if (e.song > 8) { e.song = -5; releaseHidden(G); G.emit('songEnd', { uid: e.uid }); return; }
      if (e.song - dt < 0) G.emit('song', { uid: e.uid });
      e.singing = true;
      G.p.lockWeapon = Math.max(G.p.lockWeapon || 0, 0.25);
      for (const x of others(G, e)) { x.hidden = true; x.vis = 0.07; }
    } },
  shark: { entrance: 'swoop', enterDur: 0.7, name: 'Shark', sprite: 'shark', hp: 1.8, atk: 1.7, interval: 3.0, tip: 'Blood frenzy: hits 50% harder below 35% HP.',
    ai(G, e) { if (!e.frenzied && hpFrac(e) < 0.35) { e.frenzied = true; e.atk *= 1.5; e.intervalMult *= 0.8; G.emit('prime', { uid: e.uid, text: 'BLOOD FRENZY' }); } } },
  // Jellyfish: a weapon hit on it zaps you (weapon + skills slow down a bit). Capped: once per 3 s, never a full wipe. It glows when armed.
  jellyfish: { entrance: 'drop', enterDur: 0.7, name: 'Jellyfish', sprite: 'jellyfish', hp: 2.0, atk: 0, interval: 99, flying: true, tip: 'Weapon hits shock you. Jab it instead.',
    onDamage(G, e, dmg, o) {
      if (o.weapon && !(e.zapT > G.time)) {
        e.zapT = G.time + 3;
        chill(G, { weapon: G.st.cd * 0.8, skills: 2.5 });
        G.p.charges = Math.max(0, G.p.charges - 1);
        G.emit('zapped', { uid: e.uid });
      }
      return dmg;
    },
    ai(G, e) { e.armed = !(e.zapT > G.time); } },
  // Scorpion: poison FIXED (no crash): every 3rd attack is a telegraphed STINGER, unblockable 3-stack poison. Stun it to stop it.
  scorpion: { entrance: 'scurry', enterDur: 0.6, name: 'Scorpion', sprite: 'scorpion', hp: 1.5, atk: 1.2, interval: 3.8, tip: 'The stinger poisons through the shield. Stun it.',
    ai(G, e, dt) {
      tick(e, 'sting', dt, 8, () => {
        if (!ready(e)) return false;
        special(G, e, { name: 'STINGER', windup: 1.3, mult: 1.0, unblockable: true, heavy: true, poison: 3 });
      }, 4.5);
    } },
  // Gargoyle: armored, takes half damage; spear / hammer / Smash pierce it.
  gargoyle: { entrance: 'drop', enterDur: 0.8, name: 'Gargoyle', sprite: 'gargoyle', hp: 1.8, atk: 1.4, interval: 4.0, tip: 'Stone skin: half damage. Pierce it.',
    onDamage(G, e, dmg, o) { return (G.st.wt.pierce && o.weapon) || o.breaks ? dmg : dmg * 0.65; } },

  // Mini-boss: Hydra. Regenerates 1% per 3 s (capped to 8% total); when it falls it splits into 3 heads (half the bulk each).
  hydra: { entrance: 'bossdrop', name: 'Hydra', title: 'MANY-HEADED TERROR', sprite: 'hydra', mini: true, hp: 30, atk: 1.35, interval: 3.0,
    heavy: { name: 'TRIPLE BITE', every: 3, windup: 1.4, mult: 2.5 },
    split: { into: 'hydrahead', n: 3 },
    phases: [{ at: 0.5, name: 'HEADS ENRAGE', interval: 0.85 }],
    tip: 'Burst it down: regen, then it splits in three.',
    ai(G, e, dt) { tick(e, 'regen', dt, 3, () => { if ((e.regen || 0) < 0.08) { heal(e, 0.01); e.regen = (e.regen || 0) + 0.01; } }, 3); } },
  hydrahead: { entrance: 'drop', enterDur: 0.5, name: 'Hydra Head', sprite: 'hydrahead', hp: 3.2, atk: 0.8, interval: 2.6, xp: 0.5, gold: 0.5, noLoot: true },

  // Boss: Possessed Knight. Four armor phases: each lost plate staggers him 1.5 s, makes him faster (-20% interval) and
  // exposes him: damage taken x0.5 / 0.75 / 1.0 / 1.25.
  possessedknight: { entrance: 'bossdrop', name: 'Possessed Knight', title: 'THE HOLLOW BLADE', sprite: 'possessedknight', boss: true, hp: 40, atk: 1.55, interval: 3.0,
    heavy: { name: 'DEMON BLADE', every: 3, windup: 1.5, mult: 2.8 },
    phases: [{ at: 0.75, name: 'HELM SHATTERS', interval: 0.8 }, { at: 0.5, name: 'PLATE SHATTERS', interval: 0.8 }, { at: 0.25, name: 'THE KNIGHT FALLS APART', interval: 0.8 }],
    tip: 'Each phase strips armor: wait for the stagger, then burst.',
    onDamage(G, e, dmg) { return dmg * [0.5, 0.75, 1, 1.25][e.phase || 0]; },
    ai(G, e) {
      if (e.phase !== (e.seenPhase || 0)) {
        e.seenPhase = e.phase; e.st.stun = Math.max(e.st.stun, 1.5); e.state = 'idle'; e.timer = Math.max(e.timer, 1.2);
        e.sprite = e.phase >= 2 ? 'knightbare' : 'possessedknight';
        G.emit('armorbreak', { uid: e.uid, n: e.phase });
      }
    } },
});
