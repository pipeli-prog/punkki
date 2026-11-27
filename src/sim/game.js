// The game: profile (persistent), run flow (rooms, doors, boons), XP/gold/loot. DOM-free.
// The view drains G.events every frame; the sim never touches the screen.
import '../content/index.js'; // registers all content packs (biomes, enemies, sets…)
import { SCALE, RUN, DROPS, COMBAT, PLAYER } from '../data/balance.js';
import { PROFILE_FIELDS, MIGRATIONS, saveVersion, ROOM_TYPES, SIM_LISTENERS } from '../data/registry.js';
import { BIOMES } from '../data/biomes.js';
import { ENEMIES, AFFIXES } from '../data/enemies.js';
import { BOONS, BOON_BY_ID, BOON_RARITY } from '../data/boons.js';
import { SKILLS } from '../data/skills.js';
import { RARITIES } from '../data/items.js';
import { SETS } from '../data/sets.js';
import { makeRng } from './rng.js';
import { computeStats, setCounts } from './stats.js';
import { makeItem, rollDrop, makeSetPiece, itemName, itemPower, salvageValue } from './loot.js';
import * as C from './combat.js';
import { stepHazards } from './hazards.js';
import { RUNFLOW, modeOf, planEntry, doorsAfter } from './runflow.js';

export const SAVE_VERSION = 1; // base version; content migrations raise it (registry.saveVersion())
export const DT = 1 / 60;
const INV_CAP = 160;

export function newProfile() {
  const p = {
    v: SAVE_VERSION, level: 1, xp: 0, gold: 0, gems: 0, shards: 0, keys: 0, tokens: {}, items: [],
    equip: { weapon: null, offhand: null, helm: null, chest: null, gloves: null, boots: null, charm: null, charm2: null },
    skills: ['mend', null, null, null], best: { biome: 1, room: 0 }, pity: 0, nextId: 1, run: null,
    stats: { kills: 0, runs: 0, deaths: 0, bosses: 0, minis: 0, parries: 0, frenzies: 0, rooms: 0 },
  };
  for (const [k, make] of Object.entries(PROFILE_FIELDS)) p[k] = make();
  p.v = saveVersion();
  const sword = makeItem(p, makeRng(1), { slot: 'weapon', type: 'sword', r: 0, L: 1 });
  sword.isNew = false;
  p.items.push(sword);
  p.equip.weapon = sword.id;
  return p;
}

// Migrations by version (DESIGN §16).
export function migrate(p) {
  if (!p || typeof p !== 'object') return newProfile();
  const base = newProfile();
  for (const k of Object.keys(base)) if (p[k] === undefined) p[k] = base[k];
  for (const k of Object.keys(base.stats)) if (p.stats[k] === undefined) p.stats[k] = 0;
  for (const m of MIGRATIONS) if ((p.v || 1) < m.v) { m.fn(p); p.v = m.v; }
  p.v = saveVersion();
  return p;
}

export class Game {
  constructor(profile = newProfile(), seed = Date.now()) {
    this.profile = migrate(profile);
    this.rng = makeRng(seed);
    this.events = [];
    this.time = 0; this.tick = 0; this.uidSeq = 0;
    this.enemies = []; this.allies = []; this.timers = [];
    this.run = null;
    this.stopT = 0;
    this.biome = BIOMES[1];
    this.recalc();
    this.p = C.newPlayerState(this.st);
  }

  emit(type, data = {}) { const ev = { ...data, type }; this.events.push(ev); for (const f of SIM_LISTENERS) f(this, ev); } // data must not carry its own `type` (use rtype)
  after(t, fn) { this.timers.push({ t, fn }); }
  hitStop(t) { this.stopT = Math.max(this.stopT, t); this.emit('hitstop', { t }); }
  get d() { return this.run ? modeOf(this).d?.(this) ?? RUNFLOW.modes.biome.d(this) : 1; } // run flow: mode decides (rift/abyss)

  recalc() {
    const old = this.st;
    this.st = computeStats(this.profile, this.run?.boons || {});
    if (this.p && old) {
      this.p.hp = Math.min(this.st.maxHp, this.p.hp * this.st.maxHp / old.maxHp);
      this.p.charges = Math.min(this.p.charges, this.st.maxCharges);
    }
  }

  // ---------------- run flow ----------------
  // descend: play the biome-start transition (title → stairs → room 1) before entering the first room.
  startRun(resume = null, opts = {}) {
    const descend = !!opts.descend;
    const r = resume || {};
    // biome: explicit choice > resumed run > latest unlocked biome (beating a boss unlocks the next one)
    const want = opts.biome ?? r.biome ?? this.profile.startBiome ?? this.profile.best.biome ?? 1;
    const biome = BIOMES[want] && want <= (this.profile.best.biome || 1) ? want : (BIOMES[this.profile.best.biome] ? this.profile.best.biome : 1);
    this.run = {
      biome, room: r.room || 1, type: r.type || 'fight', phase: 'intro', phaseT: 0,
      boons: { ...(r.boons || {}) }, history: [...(r.history || [])], doors: [], offers: null, offerReason: null,
      gained: r.gained ? { ...r.gained } : { gold: 0, xp: 0, items: 0, best: null, levels: 0 },
      kills: r.kills || 0, waves: [], wave: 0, startTime: this.time, roomTime: 0, roomTimes: [],
      mode: r.mode || opts.mode || 'biome', ext: r.ext ? { ...r.ext } : { ...(opts.ext || {}) }, plan: r.plan || null,
    };
    this.biome = BIOMES[this.run.biome];
    // run flow (src/sim/runflow.js): a mode may take over the start (rift/abyss) and generates the room plan
    if (modeOf(this).start?.(this, this.run, resume, opts) === 'handled') return;
    this.run.plan ||= (modeOf(this).plan || RUNFLOW.modes.biome.plan)(this, this.run);
    this.recalc();
    this.p = C.newPlayerState(this.st);
    if (r.hp) this.p.hp = Math.max(1, Math.min(this.st.maxHp, r.hp * this.st.maxHp));
    if (r.skillCd) this.p.skillCd = [...r.skillCd];
    if (!resume) this.profile.stats.runs++;
    if (descend) {
      const run = this.run;
      run.next = run.type; run.room -= 1; run.phase = 'walk'; run.walkKind = 'start'; run.phaseT = run.walkMax = RUN.descendTime;
      this.emit('descend', {});
    } else this.enterRoom(this.run.room, this.run.type);
  }

  enterRoom(room, type) {
    const run = this.run;
    run.room = room; run.type = type;
    run.ev = run.nextDoor?.ev || planEntry(run, room)?.took?.ev || planEntry(run, room)?.ev || null; run.nextDoor = null;
    modeOf(this).enter?.(this, room, type); // rifts/abyss: per-room biome + difficulty
    run.phase = 'intro';
    run.phaseT = type === 'boss' || type === 'mini' ? RUN.bossIntroTime : RUN.introTime;
    run.roomTime = 0;
    this.enemies = []; this.allies = []; this.timers = []; this.hazards = [];
    const p = this.p;
    p.immortalUsed = false; p.charges = this.st.maxCharges; p.barrier = 0; p.frenzy = 0; p.frenzyT = 0;
    p.poison = 0; p.cdLeft = 0;
    if (this.st.flags.cdrift) p.skillCd = [0, 0, 0, 0];
    run.waves = this.composeRoom(type);
    run.wave = 0; run.waveT = 0;
    this.profile.run = {
      biome: run.biome, room, type, boons: run.boons, hp: p.hp / this.st.maxHp, history: run.history, gained: run.gained,
      kills: run.kills, skillCd: p.skillCd, mode: run.mode, ext: run.ext, plan: run.plan,
    };
    for (const f of RUNFLOW.hooks.enter) f(this, room, type); // secret encounters, variants, belt…
    this.emit('room', { room, rtype: type, d: this.d });
    if (type === 'boss' || type === 'mini') this.emit('bossintro', { id: type === 'boss' ? this.biome.boss : this.biome.mini });
    this.emit('save', {});
  }

  composeRoom(type) {
    const rng = this.rng, room = this.run.room, B = this.biome;
    const pool = B.pool.filter(([, , from]) => room >= from);
    const pick = () => rng.weighted(pool, ([, w]) => w)[0];
    const wave = n => {
      const out = [];
      let slots = 0;
      while (slots < n) {
        const id = pick();
        const def = ENEMIES[id];
        if (def.pack) { if (out.some(x => x.pack)) continue; out.push({ id, pack: def.pack }); slots += 1.5; } else { out.push({ id }); slots++; }
      }
      return out;
    };
    if (ROOM_TYPES[type]) return ROOM_TYPES[type].compose(this, { room, rng, biome: B, wave: n => wave(n) });
    switch (type) {
      // Pacing (DESIGN §1: a biome ≈ 8–12 min): fights 15–30 s, more and bigger waves deeper in the biome.
      case 'fight': {
        if (room <= 2) return [wave(3), wave(3)];
        return [wave(4), wave(room >= 7 ? 4 : 3), wave(room >= 9 ? 4 : 3)];
      }
      case 'elite': {
        const id = rng.pick(B.elites);
        const w = [wave(3), [{ id, elite: true, affix: rng.pick(Object.keys(AFFIXES)), pref: [0.5, 0.42] }, ...wave(2)]];
        return w;
      }
      case 'mini': return [[{ id: B.mini, pref: [0.5, 0.3] }]];
      case 'boss': return [[{ id: B.boss, pref: [0.5, 0.3] }]];
      case 'treasure': return [[{ id: 'chest', pref: [0.5, 0.55] }]];
      case 'event': return [[{ id: 'goldgoblin', pref: [0.5, 0.55] }]];
      default: return [];
    }
  }

  spawnWave(i) {
    const list = this.run.waves[i] || [];
    let k = 0;
    // elites make their entrance last, after the escorts
    for (const s of [...list].sort((a, b) => !!a.elite - !!b.elite)) {
      if (s.pack) {
        const base = this.rng.pick([[0.3, 0.7], [0.7, 0.72], [0.5, 0.62]]);
        for (let j = 0; j < s.pack; j++)
          C.spawnEnemy(this, s.id, { at: [base[0] + (j - 1) * 0.13, base[1] + (j % 2) * 0.1 - 0.05], delay: k * 0.22 + 0.16 * j, entrance: true, idx: j });
      } else C.spawnEnemy(this, s.id, { elite: s.elite, affix: s.affix, pref: s.pref, delay: s.elite ? k * 0.22 + 0.25 : k * 0.22, entrance: true, idx: k });
      k++;
    }
  }

  step(dt = DT) {
    if (!this.run) return;
    if (this.stopT > 0) { this.stopT -= dt; return; }
    this.time += dt; this.tick++;
    const run = this.run;
    if (this.timers.length) {
      for (const t of this.timers) t.t -= dt;
      const due = this.timers.filter(t => t.t <= 0);
      this.timers = this.timers.filter(t => t.t > 0);
      for (const t of due) t.fn();
    }
    switch (run.phase) {
      case 'intro':
        run.phaseT -= dt;
        if (run.phaseT <= 0) {
          if (ROOM_TYPES[run.type]?.onIntroEnd) ROOM_TYPES[run.type].onIntroEnd(this);
          else if (run.type === 'shrine') this.offerBoons('shrine');
          else { run.phase = 'fight'; this.spawnWave(0); }
        }
        break;
      case 'fight': {
        run.roomTime += dt;
        C.stepPlayer(this, dt);
        for (const e of [...this.enemies]) if (!e.dead) C.stepEnemy(this, e, dt);
        C.stepAllies(this, dt);
        stepHazards(this, dt);
        for (const f of RUNFLOW.hooks.step) f(this, dt); // rift heat, consumable timers, secret flee timers
        this.enemies = this.enemies.filter(e => !e.dead);
        if (run.phase !== 'fight') break;
        if (!this.enemies.length) {
          if (run.wave + 1 < run.waves.length) {
            run.waveT += dt;
            if (run.waveT >= RUN.waveGap) { run.waveT = 0; run.wave++; this.spawnWave(run.wave); this.emit('wave', { n: run.wave + 1, of: run.waves.length }); }
          } else this.roomClear();
        }
        break;
      }
      case 'clear':
        run.phaseT -= dt;
        C.stepAllies(this, dt);
        if (run.phaseT <= 0) {
          if (run.type === 'mini') this.offerBoons('mini');
          else if (run.type === 'boss') this.offerBoons('boss');
          else this.makeDoors();
        }
        break;
      case 'walk':
        run.phaseT -= dt;
        if (run.phaseT <= 0) { this.enterRoom(run.room + 1, run.next); this.emit('arrive', { kind: run.walkKind }); }
        break;
    }
  }

  roomClear() {
    const run = this.run, st = this.st;
    run.phase = 'clear'; run.phaseT = RUN.clearTime;
    run.roomTimes.push({ room: run.room, type: run.type, t: run.roomTime });
    this.p.holding = false;
    C.healPlayer(this, st.maxHp * (COMBAT.roomHeal + st.roomHeal));
    this.profile.stats.rooms++;
    const best = this.profile.best;
    if (run.room > best.room) best.room = run.room;
    if (run.type === 'mini') this.profile.stats.minis++;
    if (run.type === 'boss') this.profile.stats.bosses++;
    this.emit('clear', { room: run.room, rtype: run.type, t: run.roomTime });
    for (const f of RUNFLOW.hooks.clear) f(this);
  }

  // ---------------- doors ----------------
  // Doors come from the room plan (src/sim/runflow.js): one door by default, 2-3 at choice points.
  makeDoors() {
    const run = this.run;
    if (modeOf(this).makeDoors?.(this) === 'handled') return; // e.g. rift end → clear summary
    run.phase = 'doors';
    run.doors = doorsAfter(run).map(d => ({ type: d.type, ev: d.ev, surprise: d.surprise }));
    if (!run.doors.length) run.doors = [{ type: 'fight' }];
    this.emit('doors', {});
  }

  chooseDoor(i) {
    const run = this.run;
    if (!run || run.phase !== 'doors' || !run.doors[i]) return false;
    run.history.push(run.type);
    run.next = run.doors[i].type;
    run.nextDoor = run.doors[i];
    const pe = planEntry(run, run.room + 1);
    if (pe) pe.took = { type: run.doors[i].type, ev: run.doors[i].ev };
    run.phase = 'walk'; run.walkKind = 'door'; run.phaseT = run.walkMax = RUN.walkTime;
    this.emit('walk', { rtype: run.next, i });
    return true;
  }

  // Tap during a transition: jump to the arrival (the last 0.12 s).
  skipWalk() {
    const run = this.run;
    if (!run || run.phase !== 'walk' || run.phaseT <= 0.12) return false;
    run.phaseT = 0.12;
    this.emit('skipwalk', {});
    return true;
  }

  // ---------------- boons ----------------
  offerBoons(reason) {
    const run = this.run, owned = run.boons, rng = this.rng;
    const avail = BOONS.filter(b => {
      const max = b.max ?? BOON_RARITY[b.r].max;
      if ((owned[b.id] || 0) >= max) return false;
      if (b.needs && !b.needs.every(n => owned[n])) return false;
      return true;
    });
    const offers = [];
    const bump = reason === 'boss' ? 2.5 : reason === 'mini' ? 1.6 : 1;
    while (offers.length < 3 && offers.length < avail.length) {
      const b = rng.weighted(avail.filter(x => !offers.includes(x.id)), x => BOON_RARITY[x.r].weight * (x.r >= 2 ? bump : 1) * (x.needs ? 4 : 1));
      offers.push(b.id);
    }
    run.offers = offers; run.offerReason = reason; run.phase = 'boon';
    this.emit('boons', { reason });
  }

  // Reroll the 3 boon cards for 1 gem (DESIGN §8). Not at the Cursed Altar (its offer is the curse deal).
  canRerollBoons() { const run = this.run; return !!run && run.phase === 'boon' && run.offerReason !== 'altar' && (this.profile.gems || 0) >= 1; }
  rerollBoons() {
    if (!this.canRerollBoons()) return false;
    const run = this.run, old = run.offers || [];
    this.profile.gems -= 1;
    const e = ((this.profile.meta ||= {}).econ ||= {}), c = (e.gems ||= {}), s = (c.reroll ||= [0, 0]); s[1] += 1; // economy log
    for (let k = 0; k < 4; k++) { this.offerBoons(run.offerReason); if (run.offers.some(id => !old.includes(id))) break; }
    run.rerolls = (run.rerolls || 0) + 1;
    this.emit('boonreroll', {});
    return true;
  }

  pickBoon(i) {
    const run = this.run;
    if (!run || run.phase !== 'boon') return false;
    const id = run.offers?.[i];
    if (id) {
      run.boons[id] = (run.boons[id] || 0) + 1;
      this.recalc();
      const b = BOON_BY_ID[id];
      this.emit('boon', { id, i });
      this.emit('toast', { icon: b.icon, text: b.name.toUpperCase(), pri: 2, color: b.r });
    }
    run.offers = null;
    if (run.offerReason === 'boss') { if (modeOf(this).bossDone?.(this) !== 'handled') this.victory(); }
    else this.makeDoors();
    return true;
  }

  victory() {
    const run = this.run;
    run.phase = 'victory';
    // beating biome N's boss unlocks starting biome N+1 (capped at the last registered biome)
    const last = Math.max(...Object.keys(BIOMES).map(Number));
    this.profile.best.biome = Math.max(this.profile.best.biome, Math.min(run.biome + 1, last));
    this.profile.run = null;
    this.emit('victory', {});
    this.emit('save', {});
  }

  // Leave the run from the settings menu (never a soft-lock): ends like a death, you keep everything you found.
  canRetreat() { const r = this.run; return !!r && !['dead', 'victory', 'riftdone'].includes(r.phase); }
  retreat() {
    if (!this.canRetreat()) return false;
    this.run.retreat = true; this.p.dead = true; this.p.hp = 0; this.enemies = []; this.hazards = [];
    this.onDeath();
    return true;
  }
  onDeath() {
    const run = this.run;
    if (!run.retreat && RUNFLOW.revive?.(this)) return; // Phoenix Heart (modes pack)
    run.phase = 'dead';
    run.roomTimes.push({ room: run.room, type: run.type, t: run.roomTime, died: true });
    this.profile.stats.deaths++;
    this.profile.run = null;
    for (const f of RUNFLOW.hooks.death) f(this);
    this.p.holding = false;
    this.emit('death', {});
    this.emit('save', {});
  }

  // ---------------- rewards ----------------
  gainXp(n) {
    const st = this.st, pr = this.profile;
    n *= (1 + st.xpPct) * (1 + st.xpMult);
    if (!(n > 0)) return;
    pr.xp += n;
    if (this.run) this.run.gained.xp += n;
    while (pr.level < PLAYER.maxLevel && pr.xp >= SCALE.xpToNext(pr.level)) {
      pr.xp -= SCALE.xpToNext(pr.level);
      pr.level++;
      if (this.run) this.run.gained.levels++;
      const D0 = this.st.D, hp0 = this.st.maxHp;
      this.recalc();
      this.p.hp = this.st.maxHp;
      this.emit('level', { level: pr.level, D0, D1: this.st.D, hp0, hp1: this.st.maxHp });
      this.emit('toast', { icon: 'star', text: `LEVEL ${pr.level}!`, pri: 4 });
      for (const [id, sk] of Object.entries(SKILLS)) if (sk.unlock === pr.level) {
        const slots = PLAYER.skillSlotLevels.filter(l => l <= pr.level).length;
        const free = pr.skills.findIndex((s, i) => !s && i < slots);
        if (free >= 0 && !pr.skills.includes(id)) pr.skills[free] = id;
        this.emit('toast', { icon: id, text: `NEW SKILL: ${sk.name.toUpperCase()}`, pri: 3 });
      }
      if (PLAYER.skillSlotLevels.includes(pr.level) && pr.level > 1) this.emit('toast', { icon: 'lock', text: 'SKILL SLOT UNLOCKED', pri: 3 });
    }
  }

  gainGold(n, src, small = false) {
    const st = this.st;
    n = Math.max(1, Math.round(n * (1 + st.goldPct) * (src?.id === 'goldgoblin' ? 1 : 1)));
    this.profile.gold += n;
    if (this.run) this.run.gained.gold += n;
    this.emit('gold', { n, x: src?.x, y: src?.y, flying: src?.flying, small });
  }

  addItem(it, src) {
    const pr = this.profile;
    pr.items.push(it);
    if (this.run) {
      this.run.gained.items++;
      const g = this.run.gained;
      if (!g.best || itemPower(it) * (1 + it.r) > g.bestScore) { g.best = { name: itemName(it), r: it.r, slot: it.slot, type: it.type, set: it.set }; g.bestScore = itemPower(it) * (1 + it.r); }
    }
    this.emit('item', { item: it, x: src?.x, y: src?.y });
    if (it.set) this.emit('toast', { icon: it.slot, item: it, text: itemName(it).toUpperCase(), pri: 3, color: it.r });
    else if (it.r >= 2) this.emit('toast', { icon: it.slot === 'weapon' ? it.type : it.slot, item: it, text: `${RARITIES[it.r].name.toUpperCase()} ${it.slot === 'weapon' ? it.type.toUpperCase() : it.slot === 'charm' ? 'CHARM' : it.slot.toUpperCase()}`, pri: 2, color: it.r });
    if (pr.items.length > INV_CAP) {
      const junk = pr.items.filter(i => !this.isEquipped(i.id) && !i.set).sort((a, b) => a.r - b.r || itemPower(a) - itemPower(b))[0];
      if (junk) this.salvage(junk.id, true);
    }
  }

  rollKillDrops(e) {
    const st = this.st, L = this.d, rng = this.rng, pr = this.profile;
    const spec = { L, biome: this.run.biome, luck: st.luck };
    if (e.boss) {
      for (let i = 0; i < DROPS.bossItems; i++) this.addItem(rollDrop(pr, rng, { ...spec, bonus: Math.max(0, 2 - i) }), e);
      this.addItem(makeSetPiece(pr, rng, this.biome.set, L, Math.max(2, rollDrop(pr, rng, spec).r)), e);
      // unique weapon: guaranteed the first time (a big moment), then a rare treat (DROPS.uniqueChance)
      const got = ((pr.meta ||= {}).uniques ||= {});
      for (const u of [].concat(this.biome.unique || [], this.biome.uniques || [])) if (!got[u.type] || rng() < DROPS.uniqueChance) { got[u.type] = (got[u.type] || 0) + 1; this.addItem(makeItem(pr, rng, { slot: 'weapon', type: u.type, r: Math.max(u.r ?? 4, 4), L }), e); }
      pr.gems += 5; pr.keys += 1;
      { const ts = this.tokenSet(); pr.tokens[ts] = (pr.tokens[ts] || 0) + 1; }
      this.emit('toast', { icon: 'gem', text: '+5 GEMS  +1 TOKEN', pri: 2 });
    } else if (e.mini) {
      for (let i = 0; i < DROPS.miniBossItems; i++) this.addItem(rollDrop(pr, rng, { ...spec, bonus: 1 }), e);
      pr.gems += 2;
    } else if (e.elite) {
      this.addItem(rollDrop(pr, rng, { ...spec, bonus: 1 }), e);
      if (rng() < 0.25) this.addItem(makeSetPiece(pr, rng, this.biome.set, L, Math.max(1, rollDrop(pr, rng, spec).r)), e);
      else if (rng() < DROPS.eliteTokenChance) { { const ts = this.tokenSet(); pr.tokens[ts] = (pr.tokens[ts] || 0) + 1; } this.emit('toast', { icon: 'crown', text: 'SET TOKEN', pri: 1 }); }
    } else if (rng() < DROPS.normal * (1 + st.luck * 0.5)) this.addItem(rollDrop(pr, rng, spec), e);
  }

  openChest(e) {
    const pr = this.profile, rng = this.rng, L = this.d;
    this.gainGold(SCALE.enemyGold(L) * 14, e);
    this.addItem(rollDrop(pr, rng, { L, luck: this.st.luck, bonus: 1 }), e);
    this.addItem(rollDrop(pr, rng, { L, luck: this.st.luck }), e);
    if (rng() < 0.2) { { const ts = this.tokenSet(); pr.tokens[ts] = (pr.tokens[ts] || 0) + 1; } this.emit('toast', { icon: 'crown', text: 'SET TOKEN', pri: 1 }); }
    this.emit('chest', { uid: e.uid });
  }

  // ---------------- inventory ----------------
  isEquipped(id) { return Object.values(this.profile.equip).includes(id); }
  item(id) { return this.profile.items.find(i => i.id === id); }

  equip(id) {
    const it = this.item(id);
    if (!it) return false;
    const before = setCounts(this.profile);
    this.profile.equip[it.slot] = id;
    it.isNew = false;
    this.recalc();
    const after = setCounts(this.profile);
    for (const [s, n] of Object.entries(after)) {
      if (n >= 4 && (before[s] || 0) < 4) this.emit('toast', { icon: 'crown', text: 'SET COMPLETE!', pri: 4 }), this.emit('setcomplete', { set: s });
      else if (n >= 2 && (before[s] || 0) < 2) this.emit('toast', { icon: 'crown', text: `${SETS[s].short.toUpperCase()} 2-PIECE`, pri: 3 });
    }
    this.emit('save', {});
    return true;
  }
  unequip(slot) { this.profile.equip[slot] = null; this.recalc(); this.emit('save', {}); }

  salvage(id, quiet = false) {
    if (this.isEquipped(id)) return 0;
    const it = this.item(id);
    if (!it) return 0;
    const v = salvageValue(it);
    this.profile.items = this.profile.items.filter(i => i.id !== id);
    this.profile.shards += v;
    if (!quiet) this.emit('salvage', { n: v });
    return v;
  }
  salvageBelow(maxR) {
    let n = 0, c = 0;
    for (const it of [...this.profile.items]) if (it.r <= maxR && !it.set && !this.isEquipped(it.id)) { n += this.salvage(it.id, true); c++; }
    if (c) this.emit('salvage', { n, count: c });
    return c;
  }
  // Equip best: per slot by item power, but armor is set-aware (a 2/4-piece set bonus beats slightly bigger
  // plain pieces), and the off-hand / 2nd charm get the next best weapon / a different charm when unlocked.
  equipBest() {
    const pr = this.profile, ARM = ['helm', 'chest', 'gloves', 'boots'];
    let changed = 0;
    const put = (slot, it) => { if (it && pr.equip[slot] !== it.id) { if (slot === 'offhand' || slot === 'charm2') { pr.equip[slot] = it.id; it.isNew = false; this.recalc(); } else this.equip(it.id); changed++; } };
    const bestOf = list => list.reduce((a, b) => (!a || itemPower(b) > itemPower(a) ? b : a), null);
    for (const slot of ['weapon', 'charm']) {
      const other = slot === 'weapon' ? 'offhand' : 'charm2';
      const best = bestOf(pr.items.filter(i => i.slot === slot));
      const cur = this.item(pr.equip[slot]);
      if (best && (!cur || itemPower(best) > itemPower(cur))) { if (pr.equip[other] === best.id) pr.equip[other] = null; put(slot, best); }
    }
    // armor: plain best per slot vs. each set's best pieces filling its slots (set bonus valued at +12% / +30%)
    const plain = Object.fromEntries(ARM.map(sl => [sl, bestOf(pr.items.filter(i => i.slot === sl))]));
    const score = cfg => { const n = {}; let p = 0; for (const sl of ARM) { const it = cfg[sl]; if (!it) continue; p += itemPower(it); if (it.set) n[it.set] = (n[it.set] || 0) + 1; } const m = Math.max(0, ...Object.values(n)); return p * (m >= 4 ? 1.3 : m >= 2 ? 1.12 : 1); };
    let bestCfg = plain, bestScore = score(plain);
    for (const setId of new Set(pr.items.filter(i => i.set).map(i => i.set))) {
      const cfg = { ...plain };
      for (const sl of ARM) { const sp = bestOf(pr.items.filter(i => i.slot === sl && i.set === setId)); if (sp) cfg[sl] = sp; }
      const sc = score(cfg);
      if (sc > bestScore) { bestScore = sc; bestCfg = cfg; }
    }
    const curCfg = Object.fromEntries(ARM.map(sl => [sl, this.item(pr.equip[sl])]));
    if (bestScore > score(curCfg) * 1.0001) for (const sl of ARM) put(sl, bestCfg[sl]);
    if (pr.workshop?.dualwield) {
      const off = bestOf(pr.items.filter(i => i.slot === 'weapon' && i.id !== pr.equip.weapon)), cur = this.item(pr.equip.offhand);
      if (off && (!cur || itemPower(off) > itemPower(cur))) put('offhand', off);
    }
    if (pr.workshop?.charm2) {
      const main = this.item(pr.equip.charm);
      const c2 = bestOf(pr.items.filter(i => i.slot === 'charm' && i.id !== pr.equip.charm && i.type !== main?.type)), cur = this.item(pr.equip.charm2);
      if (c2 && (!cur || cur.type === main?.type || itemPower(c2) > itemPower(cur))) put('charm2', c2);
    }
    return changed;
  }
  // Smart loot for set tokens: the room's set, unless you already own all 4 of its pieces at a recent level, then
  // the newest set you are still collecting (so farming old biomes still feeds the set you want).
  tokenSet() {
    const pr = this.profile, want = this.biome?.set || BIOMES[1].set;
    const fresh = id => new Set(pr.items.filter(i => i.set === id && i.L >= (pr.meta?.bestD || 1) - 12).map(i => i.slot)).size >= 4;
    if (!SETS[want] || !fresh(want)) return want;
    const order = Object.keys(BIOMES).map(Number).filter(b => b >= 1 && b <= (pr.best?.biome || 1)).sort((a, b) => b - a).map(b => BIOMES[b].set).filter(id => SETS[id]);
    return order.find(id => !fresh(id)) || want;
  }
  craftSetPiece(setId) {
    const pr = this.profile;
    if ((pr.tokens[setId] || 0) < 3) return null;
    pr.tokens[setId] -= 3;
    const it = makeSetPiece(pr, this.rng, setId, Math.max(1, pr.best.room), 2);
    this.addItem(it);
    return it;
  }
  markSeen() { for (const it of this.profile.items) it.isNew = false; }

  setSkill(slot, id) {
    const pr = this.profile;
    const slots = PLAYER.skillSlotLevels.filter(l => l <= pr.level).length;
    if (slot >= slots) return false;
    const p = this.p, memo = (p.cdMemo ||= {});
    const j = pr.skills.indexOf(id);
    if (j === slot) return true;
    const cdS = p.skillCd[slot], cdJ = j >= 0 ? p.skillCd[j] : (memo[id] || 0);
    if (j >= 0) { pr.skills[j] = pr.skills[slot]; p.skillCd[j] = cdS; }
    else if (pr.skills[slot]) memo[pr.skills[slot]] = cdS;
    pr.skills[slot] = id;
    p.skillCd[slot] = cdJ;
    this.emit('save', {});
    return true;
  }
}

export { C as combat };
