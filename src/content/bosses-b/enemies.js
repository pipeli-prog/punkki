// Rift / Abyss bosses, pack B: Shadow Stalker, Storm Eagle, Eye of the Storm, Chimera, Swamp King, Phoenix.
// Each has an intro card, 2-3 phases, a signature puzzle, a named heavy attack (block / parry) and a loot-fountain death.
// FIXED vs V52: hazards are simulation objects, summons capped, cooldown wipes capped, trees never swallow taps.
import * as C from '../../sim/combat.js';
import { registerRiftBoss } from '../../data/registry.js';
import { reg, foes, others, tick, special, ready, count, chill, hpFrac, rpos, addHazard, heal } from '../bkit/sim.js';

const wave = (G, e, n, o = {}) => {
  const w = { hit: false };
  for (let i = 0; i < n; i++) addHazard(G, {
    type: 'bolt', x: 0.08 + 0.84 * (i + 0.5) / n, y: 0.42 + G.rng.range(-0.08, 0.42), t: (o.t || 1.5) + i * 0.24, tap: 1, src: e.uid, dmg: e.atk * 0.35, name: i === 0 ? (o.name || 'LIGHTNING') : null,
    onHit(G2) { if (!w.hit) { w.hit = true; chill(G2, { weapon: 1.5, skills: 2.5 }); } },
  });
};

reg({
  // Shadow Stalker: VANISH (telegraphed) hides it and drops its EYES where it stands. Tap the eyes: it is stunned 2 s and
  // revealed. Ignore them and it reveals itself after 4 s. It keeps attacking while hidden (its wind-ups stay visible).
  shadowstalker: { entrance: 'bossdrop', name: 'Shadow Stalker', title: 'THE UNSEEN BLADE', sprite: 'shadowstalker', boss: true, hp: 30, atk: 1.9, interval: 3.0,
    heavy: { name: 'SHADOW STRIKE', every: 3, windup: 1.4, mult: 2.8 },
    phases: [{ at: 0.66, name: 'DOUBLE VANISH' }, { at: 0.33, name: 'NIGHTMARE', interval: 0.85 }],
    tip: 'It vanishes. Tap its glowing eyes to stun it.',
    ai(G, e, dt) {
      if (e.hidden) {
        e.hideT -= dt;
        if (e.hideT <= 0 || !G.hazards?.some(h => h.type === 'eyes' && h.src === e.uid)) { e.hidden = false; e.vis = 1; G.emit('appear', { uid: e.uid }); }
        return;
      }
      tick(e, 'vanish', dt, e.phase ? 7 : 9, () => {
        if (!ready(e)) return false;
        special(G, e, { name: 'VANISH', windup: 0.8, fx(G2, e2) {
          e2.hidden = true; e2.hideT = 4; [e2.x, e2.y] = [0.2 + G2.rng.range(0, 0.6), 0.35 + G2.rng.range(0, 0.45)]; e2.timer = Math.min(e2.timer, 1.3);
          G2.emit('vanish', { uid: e2.uid });
          addHazard(G2, { type: 'eyes', x: e2.x, y: e2.y, t: 4, tap: 1, src: e2.uid, label: false, dmg: 0,
            onDefuse(G3, h, boss) { if (boss && !boss.dead) { boss.hidden = false; boss.vis = 1; boss.st.stun = Math.max(boss.st.stun, 2); boss.state = 'idle'; G3.emit('appear', { uid: boss.uid }); G3.emit('say', { uid: boss.uid, text: 'STUNNED' }); } } });
        } });
      }, 5);
    } },
  // Storm Eagle: flies continuously. Bolt waves (5-6 bolts, each shot down with one tap). A bolt that lands slows your weapon
  // and skills 1.5-2.5 s, at most once per wave (V52 wiped everything on every zap).
  stormeagle: { entrance: 'bossdrop', name: 'Storm Eagle', title: 'LORD OF LIGHTNING', sprite: 'stormeagle', boss: true, hp: 36, atk: 1.9, interval: 2.8, flying: true,
    heavy: { name: 'THUNDER DIVE', every: 3, windup: 1.5, mult: 2.7 },
    phases: [{ at: 0.66, name: 'STORM RISING' }, { at: 0.33, name: 'EYE OF LIGHTNING', interval: 0.85 }],
    tip: 'Shoot down the bolts. Block the dive.',
    ai(G, e, dt) {
      e.fl = (e.fl || 0) + dt;
      e.x = 0.5 + Math.sin(e.fl * 0.7) * 0.3; e.y = 0.34 + Math.sin(e.fl * 1.3) * 0.08; e.flip = Math.cos(e.fl * 0.7) > 0;
      tick(e, 'wave', dt, e.phase >= 2 ? 6.5 : e.phase ? 7.5 : 9, () => { if (G.hazards?.some(h => h.type === 'bolt')) return false; wave(G, e, e.phase ? 6 : 5, { name: 'LIGHTNING WAVE' }); }, 4);
    } },
  // Eye of the Storm: a hazard every ~3 s (max 3 live): bomb, potion (red = burn, blue = freezes your weapon, green = heals it),
  // hex (locks skills), cobweb (locks weapon). Every one can be tapped away.
  eyestorm: { entrance: 'bossdrop', name: 'Eye of the Storm', title: 'THE CALM WITHIN', sprite: 'eyestorm', boss: true, hp: 36, atk: 0.75, interval: 1.5,
    heavy: { name: 'EYE BEAM', every: 4, windup: 1.5, mult: 3.4 },
    phases: [{ at: 0.66, name: 'WILD WEATHER' }, { at: 0.33, name: 'THE STORM BREAKS', interval: 0.85 }],
    tip: 'Tap every hazard it throws. Block the eye beam.',
    ai(G, e, dt) {
      tick(e, 'haz', dt, e.phase >= 2 ? 2.2 : e.phase ? 2.6 : 3.2, () => {
        if ((G.hazards?.length || 0) >= 3) return false;
        const [x, y] = rpos(G), kind = G.rng.pick(['bomb', 'bomb', 'potion', 'potion', 'hex', 'cobweb']);
        if (kind === 'bomb') addHazard(G, { type: 'bomb', x, y, t: 4, tap: 2, src: e.uid, dmg: G.st.maxHp * 0.09, name: 'BOMB' });
        else if (kind === 'hex') addHazard(G, { type: 'hex', x, y, t: 3.6, tap: 1, src: e.uid, name: 'HEX', onLand(G2) { G2.p.lockSkills = Math.max(G2.p.lockSkills || 0, 3); G2.emit('chilled', {}); } });
        else if (kind === 'cobweb') addHazard(G, { type: 'cobweb', x, y, t: 3.6, tap: 1, src: e.uid, name: 'WEB', onLand(G2) { G2.p.lockWeapon = Math.max(G2.p.lockWeapon || 0, 2.5); G2.emit('chilled', {}); } });
        else {
          const ramp = G.rng.pick(['R', 'B', 'T']);
          addHazard(G, { type: 'potion', ramp, x, y, t: 3.5, tap: 1, src: e.uid, name: ramp === 'R' ? 'FIRE POTION' : ramp === 'B' ? 'FROST POTION' : 'HEAL POTION',
            onLand(G2, h, boss) {
              if (ramp === 'R') C.hurtPlayer(G2, boss || null, G2.st.maxHp * 0.05, { name: 'FIRE POTION', unblockable: true, poison: 2, mult: 1, cost: 1 });
              else if (ramp === 'B') G2.p.lockWeapon = Math.max(G2.p.lockWeapon || 0, 2);
              else if (boss && !boss.dead) heal(boss, 0.05);
            } });
        }
      }, 2.5);
    } },
  // Chimera: LION (hittable) and GOAT (evasive: weapon swings miss, jabs and skills still land) alternate every ~5 s with a
  // visible switch. Every 10 s it calls a Shaman or a Thunder Cloud (max 2). Falling trees do 4% damage and are NEVER tappable
  // (they never swallow taps); the occasional heart heals you when tapped.
  chimera: { entrance: 'bossdrop', name: 'Chimera', title: 'MANY MINDS, ONE ROAR', sprite: 'chimera', boss: true, hp: 42, atk: 2.0, interval: 3.8,
    heavy: { name: 'DOUBLE STRIKE', every: 3, windup: 1.5, mult: 3.0 },
    phases: [{ at: 0.66, name: 'GOAT RAGE', interval: 0.9 }, { at: 0.33, name: 'BEAST UNLEASHED', interval: 0.9 }],
    tip: 'Goat form dodges weapon swings: jab or use skills.',
    onDamage(G, e, dmg, o) { if (e.mode === 'goat' && o.weapon) { e.immuneWhy = 'DODGED'; return 0; } return dmg; },
    ai(G, e, dt) {
      e.mt = (e.mt ?? 4.5) - dt;
      if (e.mt <= 0) {
        e.mode = e.mode === 'goat' ? 'lion' : 'goat'; e.mt = e.mode === 'goat' ? 4 : 5; e.sprite = e.mode === 'goat' ? 'chimeragoat' : 'chimera';
        G.emit('say', { uid: e.uid, text: e.mode === 'goat' ? 'GOAT: DODGES SWINGS' : 'LION' }); G.emit('chilled', {});
      }
      tick(e, 'summon', dt, e.phase >= 2 ? 8 : 10, () => {
        if (count(G, 'shaman') + count(G, 'thundercloud') >= 2) return false;
        C.spawnEnemy(G, G.rng.chance(0.6) ? 'shaman' : 'thundercloud', { minion: true, noReward: true, delay: 0.8, pref: G.rng.pick([[0.2, 0.75], [0.8, 0.75]]) });
        G.emit('summon', { uid: e.uid, n: 1 });
      }, 6);
      tick(e, 'tree', dt, 3.2, () => {
        if ((G.hazards?.filter(h => h.type === 'tree').length || 0) >= 3) return false;
        const left = G.rng.chance(0.5);
        addHazard(G, { type: 'tree', x: left ? 0.04 + G.rng.range(0, 0.14) : 0.82 + G.rng.range(0, 0.14), y: 0.5 + G.rng.range(0, 0.4), t: 1.5, tap: 0, src: e.uid, dmg: G.st.maxHp * 0.04, label: false });
      }, 2);
      tick(e, 'heart', dt, 14, () => { const [x, y] = rpos(G); addHazard(G, { type: 'heart', x, y, t: 5, tap: 1, src: e.uid, label: false, onDefuse(G2) { C.healPlayer(G2, G2.st.maxHp * 0.08); } }); }, 8);
    } },
  // Swamp King: his frogs guard him (>= 2 alive = half damage); capped at 4. Tongue lash, then a poison bog cloud.
  swampking: { entrance: 'bossdrop', name: 'Swamp King', title: 'MONARCH OF THE MIRE', sprite: 'swampking', boss: true, hp: 38, atk: 1.6, interval: 3.0,
    summon: { every: 9, enemy: 'frog', n: 2, cap: 4 }, guard: { min: 2, reduce: 0.5, text: 'GUARDED: KILL THE FROGS' },
    phases: [
      { at: 0.66, name: 'TONGUE LASH', heavy: { name: 'TONGUE LASH', every: 3, windup: 1.5, mult: 2.7 } },
      { at: 0.33, name: 'BOG GAS', interval: 0.8, plague: { name: 'BOG GAS', every: 11, windup: 2.2, mult: 2.2, poison: 3 } },
    ],
    tip: 'Kill the frogs, then burst him. Stun the bog gas.' },
  frog: { entrance: 'drop', enterDur: 0.5, name: 'Bog Frog', sprite: 'frog', hp: 0.55, atk: 0.6, interval: 2.8, xp: 0.3, gold: 0.3, noLoot: true },
  // Phoenix: reborn ONCE at ~1% HP (back to 40%, with a Ring of Fire: 2 healing hearts among 4 fire hearts, and 2 Shamans).
  // It moves every 5 s leaving fire (tap to douse), and its FLAME WAVE ignites you.
  phoenix: { entrance: 'bossdrop', name: 'Phoenix', title: 'FROM ASHES, ANEW', sprite: 'phoenix', boss: true, hp: 46, atk: 2.2, interval: 3.4, flying: true,
    heavy: { name: 'FIREBALL', every: 3, windup: 1.5, mult: 2.8 },
    phases: [{ at: 0.66, name: 'ASHES RISE', interval: 0.9 }],
    tip: 'It is reborn once. Douse the fire, tap the true hearts.',
    onDamage(G, e, dmg) {
      if (!e.reborn && e.hp - dmg <= e.hpMax * 0.01) {
        e.reborn = true; const target = e.hpMax * 0.4;
        G.after(0.05, () => {
          if (e.dead) return;
          G.emit('rebirth', { uid: e.uid, x: e.x, y: e.y }); G.emit('say', { uid: e.uid, text: 'REBORN' });
          for (let i = 0; i < 6; i++) addHazard(G, { type: 'heart', bad: i >= 2, x: 0.12 + i * 0.152, y: 0.62 + (i % 2) * 0.18, t: 5, tap: 1, src: e.uid, dmg: i >= 2 ? e.atk * 0.45 : 0, label: false, onDefuse(G2, h) { if (!h.bad) C.healPlayer(G2, G2.st.maxHp * 0.1); } });
          for (let i = 0; i < 2 && count(G, 'shaman') < 2; i++) C.spawnEnemy(G, 'shaman', { minion: true, noReward: true, delay: 0.8, pref: [0.2 + i * 0.6, 0.78] });
        });
        e.state = 'idle'; e.timer = 2; e.st.stun = 0;
        return e.hp - target;      // negative = heals him back to 40% instead of dying
      }
      return dmg;
    },
    ai(G, e, dt) {
      tick(e, 'move', dt, 5, () => {
        if (e.state === 'windup') return false;
        const nx = 0.2 + G.rng.range(0, 0.6), ox = e.x, oy = e.y;
        addHazard(G, { type: 'fire', x: ox, y: oy + 0.2, t: 2.6, tap: 1, src: e.uid, dmg: e.atk * 0.4, label: false });
        e.x = nx; e.y = 0.3 + G.rng.range(0, 0.15); G.emit('swoosh', {});
      }, 4);
      tick(e, 'flame', dt, 10, () => { if (!ready(e)) return false; special(G, e, { name: 'FLAME WAVE', windup: 1.8, mult: 1.6, heavy: true, poison: 3, unblockable: false }); }, 7);
    } },
});

for (const [id, tier] of [['shadowstalker', 2], ['swampking', 2], ['stormeagle', 3], ['eyestorm', 3], ['chimera', 3], ['phoenix', 4]]) registerRiftBoss(id, { tier, pack: 'B' });
