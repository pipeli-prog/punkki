// Biome 2 (Fungal Grotto): enemies, mini-boss and boss. Mechanics are the V52 ones, fixed (telegraphed,
// counterable, capped summons, simulation-driven hazards). Hazard objects live in G.enemies (see common-a/sim.js).
import { registerEnemies } from '../../data/enemies.js';
import { SCALE } from '../../data/balance.js';
import { rollDrop } from '../../sim/loot.js';
import { hazard, spawnHazard, summon, count, foes, harm, setTag, gold } from '../common-a/sim.js';
import { tune } from '../common-a/sim.js';

const sporeCloud = hazard({
  name: 'Spore Cloud', sprite: 'sporecloud', col: 'V', taps: 3, fuse: 4.6, tip: 'Tap to blow it away or your skills stall.',
  boom(G, e) {
    const p = G.p;
    for (let i = 0; i < 4; i++) p.skillCd[i] = Math.max(p.skillCd[i], 7);
    p.poison = Math.min(5, p.poison + 1); p.poisonT = 5;
    G.emit('toast', { icon: 'skull', text: 'SPORES: SKILLS STALLED', pri: 2 });
  },
});

registerEnemies({
  spider: { entrance: 'rappel', enterDur: 0.8, name: 'Spider', sprite: 'spider', hp: 1.3, atk: 1.0, interval: 2.6,
    tip: 'Angrier with every bite (capped). Kill it early.',
    ai(G, e) { e.a0 ??= e.atk; e.atk = e.a0 * (1 + Math.min(0.3, 0.06 * e.attacks)); } },
  spiderling: { entrance: 'rappel', enterDur: 0.5, name: 'Spiderling', sprite: 'spiderling', hp: 0.35, atk: 0.45, interval: 2.4, xp: 0.25, gold: 0.25, noLoot: true },
  sporepuff: { entrance: 'sprout', enterDur: 0.8, name: 'Spore Puff', sprite: 'sporepuff', hp: 1.0, atk: 0.55, interval: 3.3,
    kind: { name: 'SPORES', windup: 0.9, poison: 1 }, tip: 'Its spores poison. Block them, or pop it first.' },
  mimic: { entrance: 'thud', enterDur: 0.7, name: 'Mimic', sprite: 'mimic', hp: 2.4, atk: 1.5, interval: 2.8, gold: 1.5,
    tip: 'That chest is a liar. It shivers before it bites.',
    ai(G, e, dt) {
      if (e.disg === undefined) { e.disg = true; e.sprite = 'chest'; e.revealT = 3.4; e.hideBars = true; }
      if (!e.disg) return;
      e.revealT -= dt; e.timer = Math.max(e.timer, 1.2);
      e.shiver = e.revealT < 1.0;
      if (e.revealT <= 0) mimicReveal(G, e);
    },
    onDamage(G, e) { if (e.disg) { mimicReveal(G, e, true); return 0; } },
    onDeath(G, e) {
      // the jackpot: coins, XP and a guaranteed item (V52: fires/webs/coins/orbs/shard)
      gold(G, 7, e); G.gainXp(SCALE.enemyXp(G.d) * 3);
      G.addItem(rollDrop(G.profile, G.rng, { L: G.d, biome: G.run.biome, luck: G.st.luck }), e);
      G.profile.shards += 2 + Math.round(G.d * 0.3);
      G.emit('toast', { icon: 'chestSmall', text: 'MIMIC LOOT!', pri: 2 });
    } },
  druid: { entrance: 'sprout', enterDur: 0.8, name: 'Druid', sprite: 'druid', hp: 1.3, atk: 0, interval: 999,
    tip: 'Empowers its friends (x2 damage). Kill it first.',
    ai(G, e, dt) {
      e.zapT = (e.zapT ?? 3.2) - dt;
      if (e.cast) {
        e.cast.t -= dt;
        const t = e.cast.to;
        if (t.dead) e.cast = null;
        else if (e.cast.t <= 0) { empower(G, t, 5); e.cast = null; }
      } else if (e.zapT <= 0) {
        const c = foes(G).filter(x => x !== e && !x.buffed && x.def.atk > 0).sort((a, b) => b.atk - a.atk)[0];
        e.zapT = 6;
        if (c) { e.cast = { to: c, t: 0.9 }; G.emit('druidcast', { uid: e.uid, to: c.uid }); }
      }
    } },
  bee: { entrance: 'swoop', enterDur: 0.7, name: 'Bee', sprite: 'bee', hp: 0.45, atk: 1.7, interval: 3.4, flying: true, pack: 2, xp: 0.5, gold: 0.5,
    kind: { name: 'DIVE', windup: 1.1 }, tip: 'Dives slowly: two taps drop it. Or block the sting.' },

  sporecloud: sporeCloud,
  web: hazard({ name: 'Web', sprite: 'web', col: 'W', taps: 2, fuse: 4.0, tip: 'Cut the web before it tangles your weapon.',
    boom(G) { G.p.cdLeft = Math.max(G.p.cdLeft, 0) + 1.6; G.emit('toast', { icon: 'lock', text: 'ENTANGLED +1.6s', pri: 2 }); } }),
  egg: hazard({ name: 'Egg Sac', sprite: 'egg', col: 'W', taps: 2, fuse: 5.5, tip: 'Pop it before it hatches.',
    boom(G, e) { summon(G, 'spiderling', 2, 5, [[e.x - 0.06, e.y], [e.x + 0.06, e.y]]); } }),

  sporeshroom: { entrance: 'bossdrop', name: 'Spore Shroom', title: 'LORD OF THE SPORES', sprite: 'sporeshroom', mini: true, hp: 26, atk: 1.3, interval: 3.2,
    heavy: { name: 'CAP SLAM', every: 4, windup: 1.4, mult: 2.5 },
    phases: [{ at: 0.5, name: 'SPORE STORM', interval: 0.85 }],
    tip: 'Tap the spore clouds or your skills stall. Parry the cap.',
    ai(G, e, dt) {
      e.cloudT = (e.cloudT ?? 4) - dt;
      const max = e.phase ? 2 : 1;
      if (e.cloudT <= 0) {
        e.cloudT = e.phase ? 6 : 9;
        if (count(G, 'sporecloud') < max) spawnHazard(G, 'sporecloud', G.rng.pick([[0.2, 0.7], [0.8, 0.72], [0.5, 0.88]]));
      }
      setTag(e, count(G, 'sporecloud') ? 'TAP THE SPORE CLOUD!' : '', R.G3);
    } },
  broodmother: { entrance: 'bossdrop', name: 'Broodmother', title: 'QUEEN OF THE WEB', sprite: 'broodmother', boss: true, hp: 36, atk: 1.45, interval: 3.0,
    heavy: { name: 'VENOM FANGS', every: 3, windup: 1.6, mult: 2.7, poison: 3 },
    phases: [{ at: 0.66, name: 'EGG CLUTCH' }, { at: 0.33, name: 'FRENZIED BROOD', interval: 0.78 }],
    tip: 'Cut webs, pop egg sacs, parry the fangs.',
    ai(G, e, dt) {
      e.a0 ??= e.atk;
      e.atk = e.a0 * (1 + Math.min(0.45, 0.03 * e.attacks));
      e.webT = (e.webT ?? 5) - dt;
      if (e.webT <= 0) { e.webT = e.phase >= 2 ? 5 : 7.5; if (count(G, 'web') < 2) spawnHazard(G, 'web', G.rng.pick([[0.22, 0.75], [0.78, 0.78], [0.5, 0.9]])); }
      if (e.phase >= 1) {
        e.eggT = (e.eggT ?? 3) - dt;
        if (e.eggT <= 0) { e.eggT = e.phase >= 2 ? 8 : 11; if (count(G, 'egg') < 2) spawnHazard(G, 'egg', G.rng.pick([[0.15, 0.6], [0.85, 0.62], [0.35, 0.92], [0.65, 0.92]])); }
      }
      e.tag = e.attacks > 2 ? `FURY +${Math.round(Math.min(0.45, 0.03 * e.attacks) * 100)}%` : '';
    } },
});

function empower(G, t, secs) {
  t.a0 ??= t.atk;
  if (t.buffed) return;
  t.buffed = true; t.buffUntil = G.time + secs; t.atk *= 2;
  G.after(secs, () => { if (t.buffed) { t.atk /= 2; t.buffed = false; } });
  G.emit('empower', { uid: t.uid });
}
function mimicReveal(G, e, ambush) {
  e.disg = false; e.sprite = 'mimic'; e.hideBars = false; e.shiver = false;
  e.timer = ambush ? 0.5 : 0.7; e.st.stun = 0;
  G.emit('reveal', { uid: e.uid, ambush });
}
const R = { G3: '#ffe58a' };

tune(['spider', 'spiderling', 'sporepuff', 'mimic', 'druid', 'bee', 'sporeshroom', 'broodmother'], { sporeshroom: 0.7, broodmother: 0.8 });
