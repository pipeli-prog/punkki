// Battle mechanics (DESIGN §2): taps, jabs, crits, frenzy, telegraphed enemy attacks, block/parry, statuses,
// skills, bosses. DOM-free. Operates on a Game (sim/game.js): G.p = player combat state, G.st = stats.
import { COMBAT, SCALE, ENTRANCE } from '../data/balance.js';
import { ENEMIES, AFFIXES, ELITE } from '../data/enemies.js';
import { SKILLS, SKILL_TIER_CD } from '../data/skills.js';
import { HOOKS } from '../data/registry.js';

export function newPlayerState(st) {
  return {
    hp: st.maxHp, charges: st.maxCharges, rechargeT: 0, releaseT: 1, holding: false, holdStart: -9,
    cdLeft: 0, frenzy: 0, frenzyT: 0, frenzyTarget: 0, lastGainT: -9, jabs: [], target: 0,
    skillCd: [0, 0, 0, 0], barrier: 0, burnT: 0, poison: 0, poisonT: 0, momentum: 0, hits: 0,
    guardianCd: 0, phoenixUsed: false, secondWindUsed: false, immortalUsed: false, immortalT: 0, adrenalT: 0,
    courtKills: 0, dead: false, hurtT: -9, dotAcc: 0,
  };
}

// ---------- spawning ----------
// Ground slots (x 0..1 across, y 0..1 from back wall to front). Flying enemies hover above their slot.
const SLOTS = [[0.5, 0.5], [0.2, 0.3], [0.8, 0.32], [0.24, 0.8], [0.76, 0.82], [0.5, 0.14], [0.5, 0.9], [0.12, 0.56], [0.88, 0.58]];
function freeSlot(G, pref) {
  const used = G.enemies.filter(e => !e.dead).map(e => [e.x, e.y]);
  const order = pref ? [pref, ...SLOTS] : SLOTS;
  let best = order[0], bestD = -1;
  for (const s of order) {
    const d = Math.min(9, ...used.map(([x, y]) => Math.hypot((x - s[0]) * 1.4, y - s[1])));
    if (d > 0.3) return s;
    if (d > bestD) { bestD = d; best = s; }
  }
  return best;
}

export function spawnEnemy(G, id, opts = {}) {
  const def = ENEMIES[id];
  const elite = !!opts.elite;
  const [sx, sy] = opts.at || freeSlot(G, opts.pref);
  const e = {
    uid: ++G.uidSeq, id, def, sprite: def.sprite, elite, affix: opts.affix || null,
    boss: !!def.boss, mini: !!def.mini, object: !!def.object, flying: !!def.flying,
    x: sx + (opts.jitter ? G.rng.range(-opts.jitter, opts.jitter) : 0), y: sy,
    hpMax: 1, hp: 1, atk: SCALE.enemyAtk(G.d) * (def.atk || 0) * (elite ? ELITE.atk : 1) * (opts.atkMult || 1),
    interval: def.interval || 3, timer: 0, state: 'idle', wind: 0, windMax: 0, kind: null, attacks: 0,
    st: { burn: 0, burnDps: 0, poison: 0, poisonT: 0, freeze: 0, freezeImm: 0, stun: 0, weak: 0, bubble: 0, bubbleT: 0 },
    born: G.time, hitT: -9, phase: 0, taps: def.taps || 0, fuse: def.fuse || 0, flee: def.flee || 0,
    summonT: def.summon ? 3 : 0, tombT: def.tomb ? 4 : 0, plagueT: 0, dotAcc: 0, guarded: false,
    flip: sx > 0.55, noReward: !!opts.noReward, minion: !!opts.minion, intervalMult: 1, tapCount: 0,
  };
  e.hpMax = e.hp = def.object ? def.taps : SCALE.enemyHp(G.d) * def.hp * (elite ? ELITE.hp : 1) * (opts.hpMult || 1);
  e.timer = e.interval * G.rng.range(0.45, 0.9) + (opts.entrance ? 0 : opts.delay || 0);
  // Entrance (spawnWave): the view animates the enemy in; until then it cannot be tapped and does not act.
  if (opts.entrance) {
    e.enterDelay = opts.delay || 0;
    e.enterDur = elite ? ENTRANCE.elite : def.enterDur ?? ENTRANCE[e.boss ? 'boss' : e.mini ? 'mini' : id] ?? ENTRANCE.default;
    e.enter = e.enterDelay + e.enterDur;
    e.enterIdx = opts.idx || 0;
  } else e.enter = 0;
  if (e.affix === 'shielded') e.st.bubble = 1;
  G.enemies.push(e);
  G.emit('spawn', { uid: e.uid, e });
  return e;
}

export const entering = (G, e) => G.time - e.born < e.enter;
export const alive = G => G.enemies.filter(e => !e.dead);
export const fighters = G => G.enemies.filter(e => !e.dead && !e.object);

// ---------- player actions ----------
export function shieldDown(G) {
  const p = G.p;
  if (p.holding || p.lockBlock > 0) return;
  p.holding = true; p.holdStart = G.time; p.releaseT = 0;
}
export function shieldUp(G) { G.p.holding = false; }

export function tapEnemy(G, uid) {
  const e = G.enemies.find(x => x.uid === uid && !x.dead);
  if (!e || G.run?.phase !== 'fight' || G.p.dead || entering(G, e) || e.hidden || e.untargetable) return false;
  const p = G.p, st = G.st;
  if (e.object) return tapObject(G, e);
  p.target = uid;
  if ((p.cdLeft <= 0 || HOOKS.modesFocus?.(G)) && !(p.lockWeapon > 0)) {
    weaponHit(G, e, 1, 0);
    p.cdLeft = st.cd / (p.adrenalT > 0 ? 1 + st.adrenal : 1) * (HOOKS.modesCd?.(G) ?? 1); // modes: Spice, Sluggish heat
    G.emit('swing', { uid });
    return true;
  }
  if (HOOKS.offhand?.(G, e)) return true; // dual wield: the off-hand strikes when ready (src/meta)
  p.jabs = p.jabs.filter(t => G.time - t < 1);
  if (p.jabs.length >= COMBAT.jabMaxPerSec) return false;
  p.jabs.push(G.time);
  dealDamage(G, e, st.D * COMBAT.jabMult * (st.wt.jabMult || 1) * (1 + st.jabPct), { kind: 'jab' });
  p.cdLeft = Math.max(0, p.cdLeft - COMBAT.jabCdCut * (st.wt.jabCut || 1));
  gainFrenzy(G, e, COMBAT.frenzyPerJab);
  G.emit('jab', { uid });
  return true;
}

function tapObject(G, e) {
  e.tapCount++;
  if (e.id === 'goldgoblin') {
    const p = G.p;
    p.jabs = p.jabs.filter(t => G.time - t < 1);
    if (p.jabs.length >= 12) return false;
    p.jabs.push(G.time);
    // per tap: 0.6 kills' worth of this room's gold, growing +2%/tap (capped ×2): a full goblin ≈ one biome of kill gold
    const gold = SCALE.enemyGold(G.d) * (G.biome.goblinGold || 14) / 14 * 0.6 * Math.min(2, 1 + e.tapCount * 0.02);
    G.gainGold(gold, e);
    e.hitT = G.time;
    G.emit('tapobj', { uid: e.uid });
    return true;
  }
  e.hp -= e.def.tapPower?.(G, e) ?? 1; e.hitT = G.time;
  G.emit('tapobj', { uid: e.uid });
  if (e.hp <= 0) {
    e.dead = true;
    e.def.onTapKill?.(G, e);
    if (e.id === 'chest') G.openChest(e);
    G.emit('kill', { uid: e.uid, e, object: true });
  }
  return true;
}

function weaponHit(G, e, scale, depth) {
  const p = G.p, st = G.st, f = st.flags;
  p.hits++;
  let crit = G.rng() < st.critChance || !!HOOKS.modesCrit?.(G), critMult = st.critMult; // modes: Sharpening Brick
  if (f.avatar && p.hits % 10 === 0) { crit = true; critMult = Math.max(critMult, 4); }
  const o = { kind: 'hit', crit, critMult, weapon: true };
  if (f.twinsouls) {
    dealDamage(G, e, st.D * 0.6 * scale, o);
    G.after(0.09, () => !e.dead && dealDamage(G, e, st.D * 0.6 * scale, { ...o, crit: G.rng() < st.critChance }));
  } else dealDamage(G, e, st.D * scale, o);
  p.momentum = Math.min(0.4, p.momentum + st.momentum);
  onHitEffects(G, e);
  HOOKS.modesHit?.(G, e, scale, depth); // modes: Whirl Totem
  if (st.wt.onHit && !e.dead) st.wt.onHit(G, e, scale, depth, p.hits); // unique weapons (Katana, Mjolnir)
  if (st.wt.cleave) for (const n of neighbours(G, e)) dealDamage(G, n, st.D * st.wt.cleave * scale, { kind: 'hit', crit, critMult, weapon: true });
  if (st.wt.stun) stun(G, e, st.wt.stun);
  const chain = st.chain * (f.plasma ? 2 : 1);
  if (chain && G.rng() < Math.min(0.8, chain)) {
    const arcs = f.plasma ? 2 : 1;
    const others = fighters(G).filter(x => x !== e);
    for (let i = 0; i < arcs && others.length; i++) {
      const t = others.splice(Math.floor(G.rng() * others.length), 1)[0];
      G.emit('arc', { from: e.uid, to: t.uid });
      dealDamage(G, t, st.D * 0.4, { kind: 'chain' });
      if (f.plasma) burn(G, t);
    }
  }
  if (st.echo && (depth === 0 || (f.mirror && depth < 3)) && G.rng() < st.echo)
    G.after(0.14, () => { if (!e.dead) { G.emit('echo', { uid: e.uid }); weaponHit(G, e, scale, depth + 1); } });
  gainFrenzy(G, e, COMBAT.frenzyPerHit * (1 + (st.wt.frenzy || 0)));
}

function onHitEffects(G, e) {
  if (e.dead) return;
  const st = G.st, f = st.flags, p = G.p;
  if (p.frenzyT > 0 || f.inferno || G.rng() < st.burnChance) burn(G, e);
  if (f.frostbind) freeze(G, e, 0.5);
  else if (G.rng() < st.freezeChance) freeze(G, e, 1);
  if (G.rng() < st.poisonChance) poison(G, e, 1);
  if (G.rng() < st.stunChance) stun(G, e, 0.6);
  HOOKS.hit?.(G, e);
}

export function neighbours(G, e) {
  return fighters(G).filter(x => x !== e && Math.hypot((x.x - e.x) * 1.2, x.y - e.y) < 0.42).slice(0, 2);
}

// ---------- statuses ----------
export function burn(G, e, time = COMBAT.burnTime) {
  if (e.dead || e.object) return;
  e.st.burn = Math.max(e.st.burn, time);
  e.st.burnDps = Math.max(e.st.burnDps, G.st.D * COMBAT.burnPct);
}
export function poison(G, e, n) {
  if (e.dead || e.object) return;
  e.st.poison = Math.min(COMBAT.poisonMax, e.st.poison + n); e.st.poisonT = 5;
}
export function freeze(G, e, t, force = false) {
  if (e.dead || e.object || (!force && e.st.freezeImm > 0)) return;
  if (e.boss) t *= 0.5;
  e.st.freeze = Math.max(e.st.freeze, t);
  interrupt(G, e);
}
export function stun(G, e, t) {
  if (e.dead || e.object) return;
  if (e.boss || e.mini) t *= 0.6;
  e.st.stun = Math.max(e.st.stun, t);
  interrupt(G, e);
}
function interrupt(G, e) {
  if (e.state === 'windup') {
    e.state = 'idle'; e.timer = Math.max(e.timer, 0.5);
    G.emit('interrupt', { uid: e.uid, name: e.kind?.name });
  }
}

// ---------- damage pipeline (player → enemy), DESIGN §2.4 ----------
export function dealDamage(G, e, base, o = {}) {
  if (e.dead || e.object) return 0;
  const st = G.st, p = G.p, f = st.flags;
  const dot = o.kind === 'burn' || o.kind === 'poison' || o.kind === 'beam';
  let m = 1, add2 = 0;
  if (o.crit) m *= o.critMult || st.critMult;
  if (p.frenzyT > 0 && !dot) m *= COMBAT.frenzyMult;
  let add = st.dmgPct + p.momentum;
  if (f.soulharvest) add += Math.min(1, (G.run?.kills || 0) * 0.01);
  if (f.berserk) add += 1 - p.hp / st.maxHp;
  if (!e.boss && !e.mini) add += st.vsNormal;
  const frac = e.hp / e.hpMax;
  if (frac < 0.3) add += st.vsLow;
  if (frac < 0.4) add += st.vsLow40;
  if (f.glacial && e.st.freeze > 0) add += 0.4;
  if (o.weapon && (st.wtype === 'hammer' || st.wtype === 'axe') && st.heavyPct) add2 = st.heavyPct; // Sapper's Gloves
  m *= 1 + Math.min(COMBAT.addCap, add + add2);
  for (const x of G.enemies) if (!x.dead && x.def.playerDmgMult) m *= x.def.playerDmgMult; // Banshee-style auras
  if (e.boss || e.mini) m *= 1 + st.bossDmg;
  if (HOOKS.dmg) m *= HOOKS.dmg(G, e, o);
  if (HOOKS.modesDmg) m *= HOOKS.modesDmg(G, e, o); // modes: rift heat, Frostbite, Golden Greed
  if (o.weapon && e.flying && st.wt.vsFlying) m *= st.wt.vsFlying;
  if (o.kind === 'skill') m *= st.skillDmg * (1 + (st.skillBonus || 0));
  if (e.st.poison > 0 && st.vsPoisoned) m *= 1 + st.vsPoisoned; // Broodweave Mitts
  const pierce = (o.weapon && st.wt.pierce) || o.breaks;
  if (e.st.bubble && !dot) {
    e.st.bubble = 0; e.st.bubbleT = AFFIXES.shielded.bubble;
    G.emit('pop', { uid: e.uid });
    if (!pierce) return 0;
  }
  if (e.affix === 'armored' && !pierce) m *= 1 - AFFIXES.armored.armor;
  if (e.guarded && !dot) m *= 1 - e.def.guard.reduce;
  let dmg = Math.max(0, base * m);
  if (e.def.onDamage) dmg = e.def.onDamage(G, e, dmg, o) ?? dmg; // content hook: immunity, evade, reveal
  e.hp -= dmg;
  if (!dot) e.hitT = G.time;
  if (dot) {
    e.dotAcc += dmg;
  } else if (dmg <= 0 && base > 0) G.emit('immune', { uid: e.uid, why: e.immuneWhy });
  else G.emit('dmg', { uid: e.uid, n: dmg, crit: !!o.crit, kind: o.kind || 'hit', big: o.crit && dmg >= st.D * COMBAT.bigCrit, guarded: e.guarded });
  if (st.lifesteal && !dot) healPlayer(G, dmg * st.lifesteal, true);
  if (e.hp <= 0) killEnemy(G, e);
  else if ((f.reaper || (o.weapon && st.wt.execute)) && !e.boss && !e.mini && e.hp / e.hpMax < 0.15) { G.emit('execute', { uid: e.uid }); killEnemy(G, e); }
  return dmg;
}

function gainFrenzy(G, e, amt) {
  const p = G.p;
  if (p.frenzyT > 0 || e.dead) return;
  amt *= 1 + G.st.frenzyRate;
  if (p.frenzyTarget !== e.uid) { p.frenzyTarget = e.uid; amt *= 0.5; }
  p.frenzy = Math.min(COMBAT.frenzyPips, p.frenzy + amt);
  p.lastGainT = G.time;
  if (p.frenzy >= COMBAT.frenzyPips) {
    p.frenzyT = COMBAT.frenzyTime + (G.st.timerBonus || 0); p.frenzy = 0;
    G.profile.stats.frenzies++;
    G.emit('frenzy', { uid: e.uid });
  }
}

export function healPlayer(G, n, quiet = false) {
  const p = G.p;
  if (p.dead || n <= 0) return;
  const before = p.hp;
  p.hp = Math.min(G.st.maxHp, p.hp + n);
  if (!quiet && p.hp - before >= 1) G.emit('heal', { n: p.hp - before });
}

// ---------- kills ----------
export function killEnemy(G, e) {
  if (e.dead) return;
  if (e.def.preDeath?.(G, e) === true) return; // content hook: revive / transform instead of dying
  e.dead = true; e.hp = 0;
  const p = G.p, st = G.st, d = G.d;
  G.emit('kill', { uid: e.uid, e });
  e.def.onDeath?.(G, e);
  if (e.boss || e.mini) {
    for (const o of G.enemies) if (!o.dead && o !== e) { o.dead = true; G.emit('kill', { uid: o.uid, e: o, poof: true }); }
  }
  if (!e.noReward) {
    const kx = e.boss ? 20 : e.mini ? 10 : e.elite ? 3 : 1, kg = e.boss ? 50 : e.mini ? 20 : e.elite ? 4 : 1;
    G.gainXp(SCALE.enemyXp(d) * (e.def.xp ?? 1) * kx);
    G.gainGold(SCALE.enemyGold(d) * (e.def.gold ?? 1) * kg * (1 + st.goldMult), e);
    if (st.killCoin) G.gainGold(SCALE.enemyGold(d) * st.killCoin, e, true);
    G.rollKillDrops(e);
  }
  if (e.minion && e.def === ENEMIES.rat_minion && !e.noReward) G.gainGold(SCALE.enemyGold(d) * 0.3, e);
  G.run.kills++;
  G.profile.stats.kills++;
  if (st.killHeal) healPlayer(G, st.maxHp * st.killHeal);
  if (st.adrenal) p.adrenalT = 3 + (st.timerBonus || 0);
  p.courtKills++;
  if (st.court && p.courtKills % st.court.every === 0) summonCourt(G);
  if (e.def.split) for (let i = 0; i < e.def.split.n; i++) {
    const s = spawnEnemy(G, e.def.split.into, { at: [Math.max(0.1, Math.min(0.9, e.x + (i ? 0.13 : -0.13))), Math.min(0.92, e.y + 0.04)], delay: 0.6, noReward: e.noReward });
    s.born = G.time;
  }
  G.hitStop(e.boss ? 0.3 : e.mini ? 0.2 : COMBAT.hitStopKill);
}

function summonCourt(G) {
  const c = G.st.court;
  for (let i = 0; i < c.minions; i++)
    G.allies.push({ uid: ++G.uidSeq, t: c.time, atkT: 0.4 + i * 0.3, x: i ? 0.72 : 0.28, y: 0.97, hop: 0 });
  G.emit('toast', { icon: 'crown', text: 'ROYAL COURT!', pri: 3 });
}

// ---------- skills ----------
export function skillCd(G, id) {
  return SKILLS[id].cd * (1 - SKILL_TIER_CD * (HOOKS.skillTier?.(G, id) || 0)) * G.st.skillCdMult;
}
export function useSkill(G, i) {
  const id = G.profile.skills[i], p = G.p, st = G.st;
  if (!id || p.skillCd[i] > 0 || p.lockSkills > 0 || G.run?.phase !== 'fight' || p.dead) return false;
  if (!(HOOKS.skillOwned ? HOOKS.skillOwned(G, id) : G.profile.level >= SKILLS[id].unlock)) return false;
  const sk = SKILLS[id], foes = fighters(G);
  const tgt = foes.find(e => e.uid === p.target) || foes.find(e => e.boss || e.mini) || foes[0];
  // data-driven skills (src/meta/skills.js): sk.use(G, ctx) → false = not usable now
  if (sk.use) { if (sk.use(G, { foes, tgt, st, p, T: HOOKS.skillTier?.(G, id) || 0 }) === false) return false; }
  else switch (id) {
    case 'mend': healPlayer(G, st.maxHp * sk.heal); break;
    case 'zap': for (const e of foes) { dealDamage(G, e, st.D * sk.dmg, { kind: 'skill' }); stun(G, e, sk.stun); } break;
    case 'smash': if (!tgt) return false; dealDamage(G, tgt, st.D * sk.dmg, { kind: 'skill', breaks: true, crit: G.rng() < st.critChance }); stun(G, tgt, 0.4); break;
    case 'barrier': p.barrier = Math.max(p.barrier, sk.hits); break;
    case 'ignite': for (const e of foes) burn(G, e, sk.time); break;
    case 'freeze': for (const e of foes) freeze(G, e, sk.time, true); break;
  }
  p.skillCd[i] = skillCd(G, id);
  G.emit('skill', { id, i, uid: tgt?.uid });
  return true;
}

// ---------- enemy attacks ----------
function phaseDef(e) { return e.def.phases && e.phase > 0 ? e.def.phases[e.phase - 1] : null; }
function heavyDef(e) {
  if (e.def.heavy) return e.def.heavy;
  for (let i = e.phase; i > 0; i--) if (e.def.phases[i - 1].heavy) return e.def.phases[i - 1].heavy;
  return null;
}

function startAttack(G, e, plague) {
  let kind = { name: null, mult: 1, cost: 1, windup: e.boss || e.mini || e.elite ? COMBAT.windupElite : COMBAT.windupNormal };
  const h = heavyDef(e);
  if (plague) kind = { name: plague.name, mult: plague.mult, cost: 99, windup: plague.windup, unblockable: true, poison: plague.poison };
  else if (h && e.attacks % h.every === h.every - 1) kind = { name: h.name, mult: h.mult, cost: 2, windup: h.windup, heavy: true, poison: h.poison, unblockable: h.unblockable };
  if (!plague) e.attacks++;
  if (e.def.kind && !kind.name) Object.assign(kind, e.def.kind); // per-enemy attack flavour (poison, unblockable, windup)
  e.state = 'windup'; e.wind = e.windMax = kind.windup; e.kind = kind;
  G.emit('windup', { uid: e.uid, kind });
}

// Content hook: a named, telegraphed special (wind-up bar + name over the enemy). kind.fx(G, e, kind) runs when it lands
// unless the enemy was stunned/frozen/killed first (that is the counter). kind: { name, windup, fx, mult?, unblockable? }.
export function startSpecial(G, e, kind) {
  if (e.state === 'windup' || e.dead) return false;
  e.state = 'windup'; e.wind = e.windMax = kind.windup || 1.2;
  e.kind = { mult: 0, cost: 99, unblockable: !(kind.mult > 0), ...kind };
  G.emit('windup', { uid: e.uid, kind: e.kind });
  return true;
}

function landAttack(G, e) {
  e.state = 'idle';
  const kind = e.kind;
  e.timer = e.interval * e.intervalMult * G.rng.range(0.85, 1.15);
  let raw = e.atk * kind.mult;
  if (e.affix === 'enraged' && e.hp < e.hpMax * 0.5) raw *= 1 + AFFIXES.enraged.rage;
  if (e.st.weak > 0) raw *= COMBAT.weakMult;
  G.emit('attack', { uid: e.uid, kind });
  if (e.buffUntil > G.time) raw *= e.buffMult || 1;
  if (kind.fx) { kind.fx(G, e, kind); if (!(kind.mult > 0)) return; }
  hurtPlayer(G, e, raw, kind);
}

export function hurtPlayer(G, e, raw, kind = {}) {
  const p = G.p, st = G.st;
  if (p.dead) return;
  if (p.immortalT > 0) { G.emit('phit', { immune: true }); return; }
  if (p.holding && !kind.unblockable && G.time - p.holdStart <= COMBAT.parryWindow + (st.wt.parry || 0)) {
    G.profile.stats.parries++;
    if (e) {
      stun(G, e, COMBAT.parryStun / (e.boss || e.mini ? 0.6 : 1));
      dealDamage(G, e, st.D * COMBAT.parryReflect, { kind: 'reflect' });
    }
    G.emit('parry', { uid: e?.uid });
    G.hitStop(0.12);
    return;
  }
  if (p.holding && !kind.unblockable && p.charges > 0) {
    const cost = kind.cost || 1;
    if (p.charges >= cost) {
      p.charges -= cost;
      G.emit('block', { uid: e?.uid, heavy: cost > 1 });
      if (st.spikedBlock && e) dealDamage(G, e, st.D * st.spikedBlock, { kind: 'reflect' });
      return;
    }
    p.charges = 0; raw *= 0.5;
    G.emit('block', { uid: e?.uid, broken: true });
  }
  if (HOOKS.hurt) { raw = HOOKS.hurt(G, e, raw, kind); if (!(raw > 0)) return; }
  if (HOOKS.modesHurt) { raw = HOOKS.modesHurt(G, e, raw, kind); if (!(raw > 0)) return; } // modes: Unbreakable, rift heat
  if (G.rng() < st.dodge) { G.emit('dodge', {}); return; }
  if (p.barrier > 0) { p.barrier--; G.emit('absorb', {}); return; }
  const dmg = raw * (1 - st.drTotal) * (1 + st.taken);
  p.hp -= dmg; p.momentum = 0; p.hurtT = G.time;
  G.emit('phit', { n: dmg, uid: e?.uid, heavy: kind.heavy || kind.unblockable });
  if (kind.poison) { p.poison = Math.min(COMBAT.playerPoisonMax, p.poison + kind.poison); p.poisonT = 5; }
  if (e && st.thorns) dealDamage(G, e, dmg * st.thorns, { kind: 'reflect' });
  if (e && e.affix === 'vampiric' && !e.dead) e.hp = Math.min(e.hpMax, e.hp + e.hpMax * AFFIXES.vampiric.heal);
  checkPlayer(G);
  return true; // damage landed (not blocked, parried or dodged)
}

function checkPlayer(G) {
  const p = G.p, st = G.st, f = st.flags;
  if (p.hp > 0) {
    if (f.immortal && !p.immortalUsed && p.hp < st.maxHp * 0.2) {
      p.immortalUsed = true; p.immortalT = 3;
      G.emit('toast', { icon: 'flame', text: 'IMMORTAL RAGE', pri: 3 });
    }
    return;
  }
  if (f.undying && !p.undyingUsed) { p.undyingUsed = true; p.hp = 1; G.emit('revive', { text: 'UNDYING' }); G.emit('undying', {}); return; }
  if (f.guardian && p.guardianCd <= 0) { p.hp = 1; p.guardianCd = 60; G.emit('revive', { text: 'GUARDIAN ANGEL' }); return; }
  if (st.revive > 0 && !p.phoenixUsed) { p.phoenixUsed = true; p.hp = st.maxHp * st.revive; G.emit('revive', { text: 'PHOENIX FEATHER' }); return; }
  if (f.secondwind && !p.secondWindUsed) { p.secondWindUsed = true; p.hp = st.maxHp * 0.3; G.emit('revive', { text: 'SECOND WIND' }); return; }
  p.hp = 0; p.dead = true;
  G.onDeath();
}

// ---------- per-tick updates ----------
export function stepPlayer(G, dt) {
  const p = G.p, st = G.st;
  if (p.dead) return;
  if (p.cdLeft > 0) p.cdLeft -= dt * (G.slowUntil > G.time ? (G.slowF || 0.5) : 1);
  for (const k of ['lockWeapon', 'lockSkills', 'lockBlock']) if (p[k] > 0) p[k] -= dt;
  if (p.lockBlock > 0 && p.holding) p.holding = false;
  stepBeam(G, p, dt);
  for (let i = 0; i < 4; i++) if (p.skillCd[i] > 0) p.skillCd[i] = Math.max(0, p.skillCd[i] - dt);
  if (!p.holding) {
    p.releaseT += dt;
    if (p.charges < st.maxCharges && p.releaseT > COMBAT.blockRechargeDelay) {
      p.rechargeT += dt * (1 + (st.rechargeRate || 0));
      if (p.rechargeT >= COMBAT.blockRecharge) { p.rechargeT = 0; p.charges++; G.emit('charge', {}); }
    }
  }
  if (p.charges >= st.maxCharges) p.rechargeT = 0;
  if (p.frenzyT > 0) { p.frenzyT -= dt; if (p.frenzyT <= 0) G.emit('frenzyEnd', {}); }
  else if (G.time - p.lastGainT > COMBAT.frenzyDecayDelay) p.frenzy = Math.max(0, p.frenzy - COMBAT.frenzyDecay * dt);
  if (p.adrenalT > 0) p.adrenalT -= dt;
  if (p.immortalT > 0) p.immortalT -= dt;
  if (p.guardianCd > 0) p.guardianCd -= dt;
  if (st.regen) healPlayer(G, st.maxHp * st.regen * dt, true);
  if (p.poison > 0) {
    p.poisonT -= dt;
    const d = st.maxHp * COMBAT.playerPoisonPct * p.poison * dt;
    p.hp -= d; p.dotAcc += d;
    if (p.poisonT <= 0) p.poison = 0;
    if (p.dotAcc >= 1 && (G.tick % 30 === 0)) { G.emit('phit', { n: p.dotAcc, dot: true }); p.dotAcc = 0; }
    checkPlayer(G);
  }
}

export function stepEnemy(G, e, dt) {
  const s = e.st;
  if (entering(G, e)) return;
  if (e.object) return stepObject(G, e, dt);
  if (s.burn > 0) { s.burn -= dt; dealDamage(G, e, s.burnDps * dt, { kind: 'burn' }); if (s.burn <= 0) s.burnDps = 0; }
  if (s.poison > 0 && !e.dead) {
    s.poisonT -= dt;
    dealDamage(G, e, s.poison * COMBAT.poisonPct * G.st.D * dt, { kind: 'poison' });
    if (s.poisonT <= 0) s.poison = 0;
  }
  if (e.dotAcc > 0 && (G.tick + e.uid * 7) % 30 === 0) {
    G.emit('dmg', { uid: e.uid, n: e.dotAcc, kind: e.dotKind === 'beam' ? 'beam' : s.poison > 0 ? 'poison' : 'burn' }); e.dotAcc = 0; e.dotKind = null;
  }
  if (e.dead) return;
  if (s.freezeImm > 0) s.freezeImm -= dt;
  if (s.weak > 0) s.weak -= dt;
  if (e.affix === 'shielded' && !s.bubble) { s.bubbleT -= dt; if (s.bubbleT <= 0) { s.bubble = 1; G.emit('bubble', { uid: e.uid }); } }
  if (s.freeze > 0) { s.freeze -= dt; if (s.freeze <= 0) s.freezeImm = COMBAT.freezeImmune; return; }
  const speed = (1 - G.st.slow) * (e.affix === 'swift' ? 1 + AFFIXES.swift.speed : 1) * (e.hasteUntil > G.time ? e.hasteMult : 1) * (HOOKS.modesSpeed?.(G, e) ?? 1);
  if (e.boss || e.mini) bossLogic(G, e, dt * speed);
  if (e.def.ai) e.def.ai(G, e, dt * speed); // custom behaviour hook for new enemies (content packs)
  if (s.stun > 0) { s.stun -= dt; return; }
  if (e.state === 'idle') {
    e.timer -= dt * speed;
    if (e.plagueReady) { e.plagueReady = false; startAttack(G, e, e.plague); }
    else if (e.timer <= 0) startAttack(G, e);
  } else if (e.state === 'windup') {
    e.wind -= dt * speed;
    if (e.wind <= 0) landAttack(G, e);
  }
}

function bossLogic(G, e, dt) {
  const def = e.def;
  // phases
  if (def.phases && e.phase < def.phases.length && e.hp / e.hpMax <= def.phases[e.phase].at) {
    const ph = def.phases[e.phase++];
    if (ph.interval) e.intervalMult *= ph.interval;
    if (ph.plague) { e.plague = ph.plague; e.plagueT = 2.5; }
    G.emit('phase', { uid: e.uid, name: ph.name, n: e.phase });
    G.hitStop(0.15);
  }
  const ph = phaseDef(e);
  if (def.summon) {
    e.summonT -= dt;
    const minions = G.enemies.filter(x => !x.dead && x.minion).length;
    if (e.summonT <= 0) {
      e.summonT = def.summon.every;
      const n = Math.min(def.summon.n, def.summon.cap - minions);
      for (let i = 0; i < n; i++) spawnEnemy(G, def.summon.enemy, { minion: true, delay: 0.8, pref: i ? [0.76, 0.8] : [0.24, 0.8] });
      if (n > 0) G.emit('summon', { uid: e.uid, n });
    }
    const was = e.guarded;
    e.guarded = G.enemies.filter(x => !x.dead && x.minion).length >= def.guard.min;
    if (was !== e.guarded) G.emit(e.guarded ? 'guard' : 'unguard', { uid: e.uid });
  }
  if (def.tomb) {
    e.tombT -= dt;
    if (e.tombT <= 0) {
      e.tombT = ph?.tombEvery || def.tomb.every;
      if (G.enemies.filter(x => !x.dead && x.id === 'tombstone').length < def.tomb.max) {
        spawnEnemy(G, 'tombstone', { pref: G.rng.pick([[0.2, 0.72], [0.8, 0.74], [0.5, 0.88]]) });
        G.emit('summon', { uid: e.uid, n: 1, tomb: true });
      }
    }
  }
  if (e.plague && e.state === 'idle' && !e.plagueReady) {
    e.plagueT -= dt;
    if (e.plagueT <= 0) { e.plagueT = e.plague.every; e.plagueReady = true; }
  }
}

function stepObject(G, e, dt) {
  if (e.id === 'tombstone') {
    e.fuse -= dt;
    if (e.fuse <= 0 && !e.dead) {
      e.dead = true;
      G.emit('kill', { uid: e.uid, e, crack: true });
      spawnEnemy(G, e.def.spawn, { at: [e.x, e.y], minion: false, noReward: true, delay: 0.3 });
    }
  } else if (e.def.ai) e.def.ai(G, e, dt); else if (e.def.objStep) {
    e.def.objStep(G, e, dt);
  } else if (e.id === 'goldgoblin') {
    e.flee -= dt;
    const t = G.time - e.born - e.enter;
    e.x = 0.5 + Math.sin(t * 1.7) * 0.32;
    e.y = 0.55 + Math.sin(t * 2.9) * 0.25;
    e.flip = Math.cos(t * 1.7) > 0;
    if (e.flee <= 0 && !e.dead) { e.dead = true; G.emit('flee', { uid: e.uid, e }); }
  }
}

export function stepAllies(G, dt) {
  const c = G.st.court;
  for (const a of G.allies) {
    a.t -= dt; a.atkT -= dt; a.hop += dt;
    if (a.atkT <= 0) {
      a.atkT = c ? c.rate : 0.7;
      const foes = fighters(G);
      if (foes.length) {
        const t = foes[Math.floor(G.rng() * foes.length)];
        a.tx = t.x; a.ty = t.y; a.lunge = 0.25;
        dealDamage(G, t, G.st.D * (c ? c.dmg : 0.35), { kind: 'minion' });
      }
    }
    if (a.lunge > 0) a.lunge -= dt;
  }
  G.allies = G.allies.filter(a => a.t > 0);
}

// ---------- hold-to-beam weapons (Deathray) ----------
export function beamDown(G, uid) {
  const p = G.p, wt = G.st.wt;
  if (!wt?.beam || p.dead || G.run?.phase !== 'fight' || p.lockWeapon > 0 || p.beamCool > 0) return false;
  p.beam = { uid, t: 0 };
  return true;
}
export function beamUp(G) { G.p.beam = null; }
function stepBeam(G, p, dt) {
  if (p.beamCool > 0) p.beamCool -= dt;
  const b = p.beam;
  if (!b) { if (p.beamHeat > 0) p.beamHeat = Math.max(0, p.beamHeat - dt * 1.5); return; }
  const wt = G.st.wt;
  let t = G.enemies.find(x => x.uid === b.uid && !x.dead && !x.object && !x.hidden && !x.untargetable);
  if (!t) { t = fighters(G).find(x => !x.hidden && !x.untargetable && !entering(G, x)); if (t) b.uid = t.uid; }
  if (!t || !wt.beam || p.lockWeapon > 0) { p.beam = null; return; }
  b.t += dt; p.beamHeat = (p.beamHeat || 0) + dt;
  if (p.beamHeat > 4) { p.beam = null; p.beamCool = 2.5; p.beamHeat = 0; G.emit('beamOver', {}); return; } // overheat caps uptime
  p.target = t.uid;
  t.dotKind = 'beam';
  dealDamage(G, t, G.st.D * wt.beam * (1 + Math.min(1.5, b.t * 0.75)) * dt, { kind: 'beam' });
  if (G.tick % 6 === 0) G.emit('beam', { uid: t.uid });
}
