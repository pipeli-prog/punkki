// Rifts and the Abyss (DESIGN §13, §18). Both are run modes on the shared run flow (src/sim/runflow.js).
// Rift: a key (rare/epic/legendary/mythic) → 6/8/10/12 rooms mixing your unlocked biomes at best d + 4/8/12/16,
//   V52 choreography (M mobs, E wave encounters, B boss, S legend), chosen heat cards (+30% rewards each),
//   a free boon pick at the start, a clear summary. Cartographer: keys drop 2×, 25% kept on clear.
// Abyss: endless after the biome 8 boss: 12-room segments (elite at 6, boss at 12 from the rift/abyss pool,
//   Singularity Core every 24 rooms), +1 room index per room, checkpoints every 12 rooms, best depth record.
import { registerRoomType, onSim, RIFT_BOSSES } from '../../data/registry.js';
import { BIOMES, ABYSS } from '../../data/biomes.js';
import { ENEMIES, AFFIXES } from '../../data/enemies.js';
import { SETS } from '../../data/sets.js';
import { SCALE } from '../../data/balance.js';
import { RUNFLOW, makeBiomePlan } from '../../sim/runflow.js';
import { makeSetPiece } from '../../sim/loot.js';
import * as C from '../../sim/combat.js';
import { M, ws, bestD, goldUnit, giveGold, giveGems, giveShards, giveCur, giveItem, giveCandy, grant, track, priceScale } from './common.js';

export const RIFT_TIERS = {
  rare: { name: 'Rare Rift', idx: 1, rooms: 6, dPlus: -2, layout: 'MMMMMB', col: 'B', gold: 30, shards: 30, gems: 2, gamble: [1, 5] },
  epic: { name: 'Epic Rift', idx: 2, rooms: 8, dPlus: 1, layout: 'EEEEEEEB', col: 'V', gold: 50, shards: 60, gems: 4, gamble: [5, 10] },
  legendary: { name: 'Legendary Rift', idx: 3, rooms: 10, dPlus: 4, layout: 'EEEEBEEEEB', col: 'G', gold: 80, shards: 120, gems: 8, gamble: [10, 15] },
  mythic: { name: 'Mythic Rift', idx: 4, rooms: 12, dPlus: 7, layout: 'BEBESBEBESEB', col: 'R', gold: 120, shards: 250, gems: 15, gamble: [15, 25] },
};
export const RIFT_IDS = Object.keys(RIFT_TIERS);
export const ABYSS_D0 = 84; // room index d of Abyss depth 0 (depth N plays at d = 84 + N)
const LAYOUT_TYPE = { M: 'fight', E: 'wave', B: 'boss', S: 'special' };

// Heat cards (V52 dungeon modifiers, fixed numbers). Each: +30% rewards.
export const HEATS = {
  shielded: { name: 'Shielded', icon: 'shield', desc: 'Enemies spawn with a bubble that regrows every 8 s' },
  vampiric: { name: 'Vampiric', icon: 'drop', desc: 'Enemies heal 8% max HP when they hit you' },
  fragile: { name: 'Fragile', icon: 'heart', desc: 'Enemies have -50% HP but deal +50% damage' },
  regen: { name: 'Regenerating', icon: 'mend', desc: 'Enemies regenerate 2% max HP every 3 s' },
  phase: { name: 'Phase Shift', icon: 'wing', desc: 'Every 8 s one enemy turns invulnerable for 1.5 s' },
  berserker: { name: 'Berserker', icon: 'skull', desc: 'Enemies deal +8% per ally killed this room (max +80%)' },
  shuffle: { name: 'Shuffle', icon: 'arrow', desc: 'Enemies swap places every 10 s' },
  sluggish: { name: 'Sluggish', icon: 'boot', desc: 'Your weapon cooldown is 50% longer' },
  timeattack: { name: 'Time Attack', icon: 'clock', desc: 'Clear the rift in time: 25 s per room, 70 s per boss' },
  antimagic: { name: 'Anti-Magic', icon: 'book', desc: 'Skill cooldowns are doubled' },
  rust: { name: 'Rust', icon: 'sword', desc: 'Your weapon deals 30% less damage' },
  crowded: { name: 'Crowded', icon: 'eliteSkull', desc: 'Every wave brings 50% more enemies' },
};
export const HEAT_IDS = Object.keys(HEATS);
export const heatSlots = pr => 3 + ws(pr, 'scroll');
export const riftUnlocked = pr => (pr.best?.biome || 1) >= 3;
export const rewardMult = (heat, pr) => (1 + 0.3 * heat.length) * (1 + 0.2 * ws(pr, 'scroll'));
export const timeAttackLimit = plan => plan.reduce((s, e) => s + (e.type === 'boss' ? 70 : 25), 0);

export function giveRiftKey(G, tier, src = 'drop') {
  const k = M(G.profile).riftKeys;
  k[tier] = (k[tier] || 0) + 1;
  G.emit('riftkey', { tier, src });
  G.emit('toast', { icon: 'riftkey', text: `${tier.toUpperCase()} RIFT KEY!`, pri: 3, color: RIFT_TIERS[tier].idx + 1 });
}

const unlockedBiomes = pr => Object.keys(BIOMES).map(Number).filter(b => b >= 1 && b <= (pr.best?.biome || 1) && BIOMES[b]);
function bossPool(tierIdx, abyss) {
  const reg = Object.values(RIFT_BOSSES).filter(b => ENEMIES[b.id] && (abyss ? b.abyss !== false : b.tier <= tierIdx));
  const exact = reg.filter(b => abyss || b.tier === tierIdx);
  return (exact.length ? exact : reg).map(b => b.id);
}
function setFor(kind) { // sets 9-12: rift/abyss sets registered by the biome packs (home mentions Rift/Abyss)
  return Object.keys(SETS).filter(id => new RegExp(kind, 'i').test(SETS[id].home || ''));
}

// ---- RIFT mode
RUNFLOW.modes.rift = {
  start(G, run, resume, opts) {
    const pr = G.profile, ext = run.ext;
    G.recalc(); G.p = C.newPlayerState(G.st);
    if (resume) { // re-enter the current room (the key was spent at the start)
      if (resume.hp) G.p.hp = Math.max(1, Math.min(G.st.maxHp, resume.hp * G.st.maxHp));
      if (resume.skillCd) G.p.skillCd = [...resume.skillCd];
      if (run.room <= 0) G.offerBoons('rift'); else G.enterRoom(run.room, run.type);
      return 'handled';
    }
    const T = RIFT_TIERS[ext.tier] || RIFT_TIERS.rare;
    const keys = M(pr).riftKeys;
    if (!opts.practice && (keys[ext.tier] || 0) <= 0) { G.run = null; return 'handled'; }
    if (!opts.practice) keys[ext.tier]--;
    ext.heat = (ext.heat || []).filter(h => HEATS[h]).slice(0, heatSlots(pr));
    // rifts sit at the depth you have conquered (end of your last beaten biome / your Abyss checkpoint) + the tier's step
    const ab = M(pr).abyss, conquered = ab.unlocked ? ABYSS_D0 + (ab.checkpoint || 0) : Math.max(6, ((pr.best?.biome || 1) - 1) * 12);
    ext.dBase = Math.max(1, conquered + T.dPlus);
    const bios = unlockedBiomes(pr);
    ext.biomes = Array.from({ length: T.rooms }, () => G.rng.pick(bios));
    const pool = bossPool(T.idx, false);
    const fallback = bios.map(b => BIOMES[b].boss).filter(id => ENEMIES[id]);
    run.plan = [...T.layout].map(ch => ({ type: LAYOUT_TYPE[ch], boss: ch === 'B' ? G.rng.pick(pool.length ? pool : fallback) : undefined }));
    if (ext.heat.includes('timeattack')) ext.taLeft = ext.taMax = timeAttackLimit(run.plan);
    ext.start = G.time; ext.kills = 0;
    M(pr).rifts.heat = [...ext.heat]; M(pr).rifts.lastTier = ext.tier;
    run.biome = ext.biomes[0]; G.biome = BIOMES[run.biome];
    run.room = 0; run.type = 'start';
    G.profile.stats.runs++;
    G.emit('riftstart', { tier: ext.tier });
    G.offerBoons('rift'); // a free boon pick at the start, then the first door
    pr.run = { biome: run.biome, room: 0, type: 'start', boons: run.boons, hp: 1, history: [], gained: run.gained, kills: 0, mode: 'rift', ext, plan: run.plan };
    G.emit('save', {});
    return 'handled';
  },
  d: G => G.run.ext.dBase + Math.floor(Math.max(0, G.run.room - 1) / 2),
  label: (G, room) => `R${room}`,
  enter(G, room) {
    const run = G.run, ext = run.ext, b = ext.biomes[room - 1] || ext.biomes[0];
    run.biome = b;
    const e = run.plan[room - 1] || {}, sets = setFor('rift');
    G.biome = { ...BIOMES[b], boss: e.boss || BIOMES[b].boss, set: sets.length ? G.rng.pick(sets) : BIOMES[b].set };
  },
  bossDone(G) {
    const run = G.run;
    if (run.room < run.plan.length) { G.makeDoors(); return 'handled'; }
    riftClear(G); return 'handled';
  },
};

function riftClear(G) {
  const run = G.run, ext = run.ext, pr = G.profile, T = RIFT_TIERS[ext.tier], lines = [];
  const S = rewardMult(ext.heat, pr), d = G.d;
  giveGold(G, goldUnit(d) * T.gold * S, lines);
  giveShards(G, T.shards * S, lines);
  giveGems(G, Math.round(T.gems * S), lines);
  giveCur(G, 'gamble', Math.floor(G.rng.int(...T.gamble) * S), lines, 'GAMBLE CHESTS', 'chestSmall', '#ffe58a');
  const candies = { rare: G.rng() < 0.33 ? 1 : 0, epic: G.rng() < 0.66 ? 1 : 0, legendary: G.rng() < 0.5 ? 2 : 1, mythic: G.rng() < 0.5 ? 3 : 2 }[ext.tier];
  for (let i = 0; i < Math.ceil(candies * Math.min(2, S)); i++) giveCandy(G, lines);
  if ((ext.tier === 'epic' && G.rng() < 0.3) || (ext.tier === 'legendary' && G.rng() < 0.66)) giveItem(G, { slot: 'charm', r: Math.min(5, T.idx + 1) }, lines);
  if (ext.tier === 'legendary' && G.rng() < 0.5) giveCur(G, 'core', 1, lines, 'UNSTABLE CORE', 'core', '#d89aff');
  if (ext.tier === 'legendary' && G.rng() < 0.2) { M(pr).riftKeys.mythic++; lines.push({ icon: 'riftkey', text: 'MYTHIC RIFT KEY!', col: '#e04646' }); }
  if (ext.tier === 'mythic') {
    giveCur(G, 'core', 1, lines, 'UNSTABLE CORE', 'core', '#d89aff');
    giveCur(G, 'sing', 1, lines, 'SINGULARITY CORE', 'singcore', '#f4efe6');
    giveCur(G, 'key:mythic', 1, lines, 'MYTHIC KEY', 'key', '#e04646');
  }
  const sets = setFor('rift');
  if (sets.length && T.idx >= 2) { const it = makeSetPiece(pr, G.rng, G.rng.pick(sets), d, Math.min(5, T.idx + 1)); G.addItem(it); lines.push({ item: it, text: 'RIFT SET PIECE', col: '#d89aff' }); }
  if (ws(pr, 'cartographer') && G.rng() < 0.25) { M(pr).riftKeys[ext.tier]++; lines.push({ icon: 'riftkey', text: 'CARTOGRAPHER: KEY KEPT!', col: '#8fd0ff' }); }
  M(pr).rifts.cleared[ext.tier] = (M(pr).rifts.cleared[ext.tier] || 0) + 1;
  M(pr).rifts.bestHeat = Math.max(M(pr).rifts.bestHeat || 0, ext.heat.length);
  track(pr, 'rifts');
  ext.summary = { ok: true, lines, time: G.time - ext.start, mult: S };
  run.phase = 'riftdone';
  pr.run = null;
  G.emit('riftclear', { tier: ext.tier });
  G.emit('save', {});
}
export function riftLeave(G) { if (G.run && (G.run.phase === 'riftdone' || G.run.phase === 'dead' || G.run.phase === 'victory')) { G.run = null; G.profile.run = null; G.emit('save', {}); } }

// ---- rift room types: wave encounters (E) and the legend room (S)
registerRoomType('wave', {
  compose(G, { wave, rng }) {
    const kind = rng.pick(['trickle', 'double', 'exp']);
    G.run.enc = { kind, kills: 0, queue: 0, left: kind === 'trickle' ? 6 : kind === 'exp' ? 6 : 0 };
    if (kind === 'double') return [wave(5), wave(5)];
    if (kind === 'exp') return [wave(1)];
    return [wave(3)];
  },
});
registerRoomType('special', {
  compose(G, { wave, rng, biome }) {
    const id = rng.pick(biome.elites || [biome.pool[0][0]]);
    G.run.legendPending = true;
    return [wave(3), [{ id, elite: true, affix: rng.pick(Object.keys(AFFIXES)), pref: [0.5, 0.42] }, ...wave(2)]];
  },
});

// ---- heat + encounter logic
const heat = (G, k) => !!G.run?.ext?.heat?.includes(k);
RUNFLOW.hooks.enter.push((G, room, type) => {
  const run = G.run;
  run.heatT = { phase: 8, shuffle: 10, regen: 3 };
  if (heat(G, 'crowded') && run.waves.length) run.waves = run.waves.map(w => {
    const out = [...w], extra = Math.min(8 - w.length, Math.ceil(w.filter(s => !s.elite && ENEMIES[s.id] && !ENEMIES[s.id].object).length * 0.5));
    const pool = w.filter(s => !s.elite && !s.pack && ENEMIES[s.id] && !ENEMIES[s.id].object && !ENEMIES[s.id].boss);
    for (let i = 0; i < extra && pool.length; i++) out.push({ id: G.rng.pick(pool).id });
    return out;
  });
  if (run.mode === 'abyss') {
    const ab = M(G.profile).abyss, depth = run.ext.seg * 12 + room;
    if (depth > ab.best) { ab.best = depth; if (depth % 12 === 0 || depth === 1) G.emit('toast', { icon: 'skull', text: `NEW ABYSS RECORD: ${depth}`, pri: 2 }); }
  }
});
RUNFLOW.hooks.step.push((G, dt) => {
  const run = G.run, ext = run.ext || {};
  // wave encounters: trickle (3 alive, 6 more), exponential (each of the first 3 kills brings 2)
  const enc = run.enc;
  if (enc && run.type === 'wave') {
    const alive = C.fighters(G).length;
    if (enc.kind === 'trickle' && enc.left > 0 && alive < 3) { spawnFromPool(G); enc.left--; }
    if (enc.queue > 0) { spawnFromPool(G); enc.queue--; }
  }
  if (ext.taLeft != null && run.phase === 'fight') {
    ext.taLeft -= dt;
    if (ext.taLeft <= 0 && !G.p.dead) { G.emit('toast', { icon: 'clock', text: "TIME'S UP! THE RIFT COLLAPSES", pri: 5, col: '#e04646' }); G.p.hp = 0; G.p.dead = true; G.onDeath(); return; }
  }
  if (!ext.heat?.length) return;
  const T = run.heatT ||= { phase: 8, shuffle: 10, regen: 3 }, foes = C.fighters(G);
  if (heat(G, 'regen') && (T.regen -= dt) <= 0) { T.regen = 3; for (const e of foes) if (e.hp < e.hpMax) { e.hp = Math.min(e.hpMax, e.hp + e.hpMax * 0.02); G.emit('regen', { uid: e.uid }); } }
  if (heat(G, 'phase') && (T.phase -= dt) <= 0) { T.phase = 8; const e = G.rng.pick(foes.filter(x => !x.boss)) || foes[0]; if (e) { e.phased = true; G.emit('phased', { uid: e.uid }); G.after(1.5, () => { e.phased = false; }); } }
  if (heat(G, 'shuffle') && (T.shuffle -= dt) <= 0) {
    T.shuffle = 10;
    const ps = foes.filter(e => !e.boss && !e.mini).map(e => [e.x, e.y]);
    G.rng.shuffle(ps).forEach((p, i) => { const e = foes.filter(x => !x.boss && !x.mini)[i]; e.x = p[0]; e.y = p[1]; e.flip = e.x > 0.55; });
    if (ps.length > 1) G.emit('shuffle', {});
  }
  if (heat(G, 'shielded')) for (const e of foes) if (!e.st.bubble) { e.bubbleRe = (e.bubbleRe ?? 8) - dt; if (e.bubbleRe <= 0) { e.bubbleRe = 8; e.st.bubble = 1; G.emit('bubble', { uid: e.uid }); } }
});
function spawnFromPool(G) {
  const pool = G.biome.pool.filter(([id]) => ENEMIES[id] && !ENEMIES[id].pack).map(([id]) => id);
  C.spawnEnemy(G, G.rng.pick(pool), { entrance: true, delay: 0.1, idx: 0 });
}
onSim((G, ev) => {
  const run = G.run;
  if (!run) return;
  if (ev.type === 'spawn') {
    const e = ev.e;
    if (!e || e.object) return;
    if (heat(G, 'shielded') && !e.boss) e.st.bubble = 1;
    if (heat(G, 'fragile')) { e.hp *= 0.5; e.hpMax *= 0.5; e.dmgMult = (e.dmgMult || 1) * 1.5; }
    if (run.legendPending && e.elite) { run.legendPending = false; e.variant = 'shiny'; e.legend = true; e.shinyT = 0; e.shinySummons = 0; e.hp *= 3; e.hpMax *= 3; G.emit('toast', { icon: 'star', text: 'A LEGEND STIRS!', pri: 4, col: '#ffe58a' }); }
  }
  if (ev.type === 'kill' && !ev.object && !ev.poof && ev.e) {
    const e = ev.e;
    if (run.enc && run.type === 'wave' && run.enc.kind === 'exp' && !e.minion) { run.enc.kills++; if (run.enc.kills <= 3) run.enc.queue += 2; }
    if (run.mode === 'rift') run.ext.kills = (run.ext.kills || 0) + 1;
    if (e.legend && !e.noReward) { const lines = []; giveGems(G, 2, lines); giveShards(G, 20 + 3 * G.d, lines); giveCandy(G, lines); G.emit('toast', { icon: 'star', text: 'LEGEND SLAIN! +GEMS +CANDY', pri: 4 }); }
    // rift key drops: bosses and elites in biome runs (Cartographer doubles)
    if (run.mode === 'biome' && !e.noReward && !e.minion) {
      const k = ws(G.profile, 'cartographer') ? 2 : 1, b = run.biome;
      if (e.boss && b >= 2) {
        const r = G.rng();
        if (b >= 6 && r < 0.05 * k) giveRiftKey(G, 'legendary', 'boss');
        else if (b >= 4 && r < 0.17 * k) giveRiftKey(G, 'epic', 'boss');
        else if (r < 0.3 * k) giveRiftKey(G, 'rare', 'boss');
      } else if (e.elite && G.rng() < 0.04 * k) giveRiftKey(G, 'rare', 'elite');
    }
    // the Abyss feeds the endgame: its bosses drop legendary/mythic rift keys and sometimes a Singularity Core
    if (run.mode === 'abyss' && e.boss && !e.noReward && !e.minion && e.id !== 'singularitycore') {
      const k = ws(G.profile, 'cartographer') ? 2 : 1, r = G.rng();
      if (r < 0.2 * k) giveRiftKey(G, 'mythic', 'abyss'); else if (r < 0.45 * k) giveRiftKey(G, 'legendary', 'abyss');
      if (G.rng() < 0.25) ABYSS.dropCore?.(G, e);
    }
  }
  if (ev.type === 'phit' && ev.uid && heat(G, 'vampiric') && !ev.dot) { const e = G.enemies.find(x => x.uid === ev.uid && !x.dead); if (e) { e.hp = Math.min(e.hpMax, e.hp + e.hpMax * 0.08); G.emit('regen', { uid: e.uid }); } }
  if (ev.type === 'skill' && heat(G, 'antimagic') && ev.i != null) G.p.skillCd[ev.i] *= 2;
  // unlocks
  if (ev.type === 'victory' && run.mode === 'biome') {
    const m = M(G.profile);
    if (run.biome === 2 && !m.rifts.gift) { m.rifts.gift = 1; m.riftKeys.rare++; G.emit('toast', { icon: 'riftkey', text: 'RIFTS UNLOCKED: A FREE RARE KEY', pri: 5 }); }
    if (run.biome >= 8 && !m.abyss.unlocked) { m.abyss.unlocked = true; G.emit('toast', { icon: 'skull', text: 'THE ABYSS IS OPEN', pri: 5, col: '#d89aff' }); }
  }
});

// ---- ABYSS mode
export const abyssUnlocked = pr => !!M(pr).abyss.unlocked;
const lastBiome = () => Math.max(...Object.keys(BIOMES).map(Number).filter(n => n >= 1 && n <= 8));
function abyssSegment(G) {
  const run = G.run, ext = run.ext, depth0 = ext.seg * 12;
  run.plan = makeBiomePlan(G.rng, { merchant: RUNFLOW.merchantOk(G), nose: RUNFLOW.noseLevel(G), miniType: 'elite' });
  const nth = ext.seg + 1, sing = ENEMIES.singularitycore ? 'singularitycore' : null;
  let boss = ABYSS.pickBoss ? ABYSS.pickBoss(G.rng, nth) : null;
  if (!ENEMIES[boss]) { const pool = bossPool(4, true); boss = (depth0 + 12) % 24 === 0 && sing ? sing : G.rng.pick(pool.length ? pool : [BIOMES[lastBiome()].boss]); }
  run.plan[11].boss = boss;
  ABYSS.depth = depth0 + 1;
  for (const c of Object.keys(run.boons)) if (c.startsWith('curse_')) delete run.boons[c]; // curses last one segment
}
RUNFLOW.modes.abyss = {
  start(G, run, resume, opts) {
    if (!resume) {
      const ab = M(G.profile).abyss;
      run.ext.seg = Math.floor(Math.min(ab.checkpoint || 0, run.ext.from ?? ab.checkpoint ?? 0) / 12);
      abyssSegment(G);
    }
    return undefined; // the normal start (descend into room 1) follows
  },
  plan: G => G.run.plan,
  d: G => ABYSS_D0 + G.run.ext.seg * 12 + Math.max(1, G.run.room), // Abyss room 1 = biome 8 room 1 difficulty, then deeper
  label: (G, room) => `A${G.run.ext.seg * 12 + room}`,
  enter(G, room) {
    const run = G.run, depth = run.ext.seg * 12 + room;
    run.biome = lastBiome(); // visuals: the Abyss background (opts.bg) over the last biome's lights/stairs
    ABYSS.depth = depth;
    const all = Object.values(BIOMES).filter(b => b.pool);
    const pool = ABYSS.pool?.length ? ABYSS.pool : all.flatMap(b => b.pool.map(([id, w]) => [id, w, 1]));
    const sets = ABYSS.sets?.length ? ABYSS.sets.filter(s => SETS[s]) : setFor('abyss');
    G.biome = { ...BIOMES[run.biome], name: 'The Abyss', pool: pool.filter(([id]) => ENEMIES[id]), elites: ABYSS.elites?.length ? ABYSS.elites : all.flatMap(b => b.elites || []),
      boss: run.plan[11].boss, mini: ABYSS.mini || BIOMES[run.biome].mini, set: sets.length ? G.rng.pick(sets) : BIOMES[run.biome].set, goblinGold: ABYSS.goblinGold || 14, abyss: true, doorStyle: ABYSS.doorStyle };
  },
  bossDone(G) {
    const run = G.run, ab = M(G.profile).abyss;
    run.ext.seg++;
    ab.checkpoint = Math.max(ab.checkpoint || 0, run.ext.seg * 12);
    G.emit('toast', { icon: 'scroll', text: `CHECKPOINT: ABYSS ${run.ext.seg * 12}`, pri: 4 });

    abyssSegment(G);
    run.room = 0;
    G.makeDoors();
    return 'handled';
  },
};
void SCALE; void priceScale; void grant;
