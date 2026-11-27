// The Abyss: a mix and corruption of every biome, getting darker with depth. Sim side (agent D reads ABYSS for the run mode).
//   ABYSS.pool / elites          union of every registered biome's enemies (live getters: always current)
//   ABYSS.miniPool / bossPool()  mini-bosses, and the Rift/Abyss bosses (RIFT_BOSSES with abyss:true) + Singularity Core
//   ABYSS.pickBoss(rng, nth)     nth boss room: a random rift/abyss boss, every 4th (= every 48 rooms) the Singularity Core
//   ABYSS.sets / set             sets 11 and 12 (Phoenix Plumage, Singularity Frame): rolled per boss drop
//   ABYSS.dropCore(G, src)       grant a Singularity Core (Ascend to singularity)
import { BIOMES, ABYSS } from '../../data/biomes.js';
import { RIFT_BOSSES, registerMigration } from '../../data/registry.js';
import { grant } from '../../meta/state.js';

// v3: one Singularity Core counter (profile.stock.sing, shared with the Forge and mythic rifts)
registerMigration(3, p => { if (p.singCores > 0) { p.stock ||= {}; p.stock.sing = (p.stock.sing || 0) + p.singCores; } delete p.singCores; });

const all = key => Object.keys(BIOMES).map(Number).filter(n => n >= 1 && n <= 8).sort((a, b) => a - b).flatMap(n => BIOMES[n][key] || []);

Object.assign(ABYSS, {
  name: 'The Abyss',
  get pool() {
    const seen = new Map();
    for (const n of Object.keys(BIOMES).map(Number).filter(k => k >= 1 && k <= 8)) for (const [id, w] of BIOMES[n].pool) seen.set(id, (seen.get(id) || 0) + w);
    return [...seen].map(([id, w]) => [id, w, 1]);
  },
  get elites() { return [...new Set(all('elites'))]; },
  get miniPool() { return [...new Set(Object.keys(BIOMES).map(Number).filter(k => k <= 8).map(n => BIOMES[n].mini).filter(Boolean))]; },
  mini: 'colossus',
  boss: 'singularitycore',
  bossPool() { return [...Object.values(RIFT_BOSSES).filter(b => b.abyss).map(b => b.id)]; },
  pickBoss(rng, nth = 1) {
    if (nth % 2 === 0) return 'singularitycore';
    const pool = ABYSS.bossPool();
    return pool.length ? rng.pick(pool) : 'singularitycore';
  },
  depth: 0,            // agent D: set to the current Abyss room count; the background reads it when no opts.depth is passed
  coreEvery: 24,
  bossEvery: 12,
  set: 'phoenix',
  sets: ['phoenix', 'singularity'],
  goblinGold: 14,
  bg: 'abyss',
  ambient: 'abyss',
  lights: 'abysslight',
  stairs: 'abyss',
  doorStyle: 'abyss',
  music: 9,
  dropCore(G, src) {
    grant(G, 'sing', 1, 'singularity', true);
    G.emit('toast', { icon: 'star', text: '+1 SINGULARITY CORE', pri: 4 });
    G.emit('singCore', { x: src?.x, y: src?.y });
  },
  // depth-based darkness 0..0.78 for the background / HUD tint (96 abyss rooms = nearly black)
  darkness: depth => Math.min(0.78, Math.max(0, depth) / 110),
});
