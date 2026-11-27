// All 18 skills (DESIGN §9 + Aura). Tier T = the best rarity of that skill's item you own (0 without one).
// Effects run through sk.use(G, { foes, tgt, st, p, T }) from combat.useSkill; visuals in src/ui/meta/skillfx.js.
import { registerSkill, HOOKS, onSim } from '../data/registry.js';
import { SKILLS } from '../data/skills.js';
import { SCALE } from '../data/balance.js';
import * as C from '../sim/combat.js';
import { SKILL_UNLOCK } from './data.js';

const D = st => st.D;
const S = (id, def) => registerSkill(id, { ...SKILLS[id], ...def, unlock: SKILL_UNLOCK[id] ?? def.unlock ?? 1 });
const raw = (G, e, n) => { // fixed damage (percent-of-HP skills): bypasses damage pools on purpose
  if (e.dead) return 0;
  e.hp -= n; e.hitT = G.time;
  G.emit('dmg', { uid: e.uid, n, crit: false, kind: 'skill' });
  if (e.hp <= 0) C.killEnemy(G, e);
  return n;
};

S('mend', { name: 'Mend', cd: 30, desc: 'Heal 25% max HP', use: (G, { st, T }) => { C.healPlayer(G, st.maxHp * (0.25 + 0.03 * T)); } });
S('zap', { name: 'Zap', cd: 18, desc: 'Hit all 1.5x + stun', use: (G, { foes, st, T }) => { for (const e of foes) { C.dealDamage(G, e, D(st) * (1.5 + 0.3 * T), { kind: 'skill' }); C.stun(G, e, 1 + 0.25 * T); } } });
S('smash', { name: 'Smash', cd: 15, desc: 'Smash target for 4x', use: (G, { tgt, st, T }) => { if (!tgt) return false; C.dealDamage(G, tgt, D(st) * (4 + T), { kind: 'skill', breaks: true, crit: G.rng() < st.critChance }); C.stun(G, tgt, 0.4); } });
S('barrier', { name: 'Barrier', cd: 25, desc: 'Absorb the next 2 hits', use: (G, { p, T }) => { p.barrier = Math.max(p.barrier, 2 + (T >= 3) + (T >= 6)); } });
S('ignite', { name: 'Ignite', cd: 20, desc: 'Burn all foes 4 s', use: (G, { foes, T }) => { for (const e of foes) C.burn(G, e, 4 + T); } });
S('freeze', { name: 'Freeze', cd: 28, desc: 'Freeze all 1.5 s', use: (G, { foes, T }) => { for (const e of foes) C.freeze(G, e, 1.5 + 0.25 * T, true); } });
S('critical', { name: 'Critical', cd: 20, desc: 'Next 3 hits crit x3', use: (G, { p, T }) => { p.critN = 3 + Math.floor(T / 2); } });
S('poison', { name: 'Poison Cloud', cd: 24, desc: '5 poison on all + weak', use: (G, { foes, T }) => { for (const e of foes) { C.poison(G, e, 5 + T); e.st.weak = Math.max(e.st.weak, 4); } } });
S('drain', { name: 'Drain', cd: 32, desc: 'Hit all 1x, heal it', use: (G, { foes, st, T }) => { let n = 0; for (const e of foes) n += C.dealDamage(G, e, D(st) * (1 + 0.25 * T), { kind: 'skill' }); C.healPlayer(G, Math.min(st.maxHp * 0.35, n)); } });
S('whirl', { name: 'Whirl', cd: 35, desc: '8 s: hits hit all 50%', use: (G, { p, T }) => { p.whirlUntil = G.time + 8 + T; } });
S('gamble', { name: 'Gamble', cd: 12, desc: 'Each foe takes 0.1x-6x', use: (G, { foes, st, T }) => { for (const e of foes) { const k = 0.1 + G.rng() ** 1.6 * (5.9 + 0.5 * T); C.dealDamage(G, e, D(st) * k, { kind: 'skill', crit: k > 4 }); } } });
S('meteor', { name: 'Meteor', cd: 40, desc: 'Meteor 8x + splash', use: (G, { foes, st, T }) => { if (!foes.length) return false; const t = foes[Math.floor(G.rng() * foes.length)]; const n = D(st) * (8 + 2 * T); C.dealDamage(G, t, n, { kind: 'skill', breaks: true }); for (const e of foes) if (e !== t) C.dealDamage(G, e, n * 0.3, { kind: 'skill' }); G.p.meteorUid = t.uid; } });
S('haste', { name: 'Haste', cd: 40, desc: 'Weapon CD x0.5 for 6 s', use: (G, { p, T }) => { p.hasteUntil = G.time + 6 + T; p.cdLeft *= 0.5; } });
S('vampire', { name: 'Vampire', cd: 45, desc: 'Steal 15% HP of all', use: (G, { foes, st, T }) => { let n = 0; for (const e of foes) n += raw(G, e, e.hp * (0.15 + 0.02 * T) * (e.boss || e.mini ? 0.5 : 1)); C.healPlayer(G, Math.min(st.maxHp * 0.4, n)); } });
S('midas', { name: 'Midas', cd: 45, desc: '10 s: x3 gold, coin jabs', use: (G, { p, T }) => { p.midasUntil = G.time + 10 + T; } });
S('aura', { name: 'Aura', cd: 35, desc: '8 s: taps heal 0.5%', use: (G, { p, T }) => { p.auraUntil = G.time + 8 + T; } });
S('execute', { name: 'Execute', cd: 30, desc: 'Kill a foe below 25%', use: (G, { tgt, foes, st, T }) => {
  const lim = 0.25 + 0.02 * T;
  const t = foes.find(e => !e.boss && !e.mini && e.hp / e.hpMax < lim) || tgt;
  if (!t) return false;
  G.p.meteorUid = t.uid;
  if (!t.boss && !t.mini && t.hp / t.hpMax < lim) { G.emit('execute', { uid: t.uid }); C.killEnemy(G, t); }
  else C.dealDamage(G, t, D(st) * (6 + T), { kind: 'skill', breaks: true });
} });
S('refresh', { name: 'Refresh', cd: 60, desc: 'Reset your other skills', use: (G, { p }) => { const me = G.profile.skills.indexOf('refresh'); for (let i = 0; i < 4; i++) if (i !== me) p.skillCd[i] = 0; } });

// ---- timed skill effects (state lives on G.p; reset every run) ----
onSim((G, ev) => {
  const p = G.p;
  if (!p || !G.run) return;
  switch (ev.type) {
    case 'swing': {
      if (p.hasteUntil > G.time) p.cdLeft *= 0.5;
      if (p.whirlUntil > G.time) for (const e of C.fighters(G)) if (e.uid !== ev.uid) C.dealDamage(G, e, G.st.D * 0.5, { kind: 'chain' });
      if (p.auraUntil > G.time) C.healPlayer(G, G.st.maxHp * 0.005, true);
      break;
    }
    case 'jab': {
      if (p.auraUntil > G.time) C.healPlayer(G, G.st.maxHp * 0.005, true);
      if (p.midasUntil > G.time) { const e = G.enemies.find(x => x.uid === ev.uid); G.gainGold(SCALE.enemyGold(G.d) * 0.25, e, true); }
      break;
    }
    case 'kill': {
      const e = ev.e;
      if (p.midasUntil > G.time && e && !e.object && !e.noReward) G.gainGold(SCALE.enemyGold(G.d) * (e.boss ? 50 : e.mini ? 20 : e.elite ? 4 : 1) * 2, e);
      break;
    }
  }
});

// Critical: the next N weapon hits on your target crit for ×3.
const prevDmg = HOOKS.dmg;
HOOKS.dmg = (G, e, o) => {
  let m = prevDmg ? prevDmg(G, e, o) : 1;
  const p = G.p;
  if (p.critN > 0 && o.weapon && o.kind === 'hit' && e.uid === p.target && !o.critSkill) {
    p.critN--; o.critSkill = true;
    m *= o.crit ? 1.5 : 3; o.crit = true;
  }
  return m;
};
