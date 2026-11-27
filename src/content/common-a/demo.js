// Demo scenes for content pack A: ?demo=a2-fight|a2-mini|a2-boss ... a4-*, bosses-a-<id>, sheet-a (contact sheet of every sprite).
import { A, rect, text } from '../../ui/kit.js';
import { BIOMES } from '../../data/biomes.js';
import { ENEMIES } from '../../data/enemies.js';
import * as C from '../../sim/combat.js';
import { makeItem } from '../../sim/loot.js';
import { PAR, applyParMeta } from '../../data/balance.js';
import { ENEMY } from '../../art/sprites.js';
import { compile } from '../../gfx/sprite.js';
import { INK, RAMPS } from '../../gfx/palette.js';

const SETS_A = { 2: 'broodweave', 3: 'lichshroud', 4: 'sapper' };
const WEAPON_A = { 2: 'dagger', 3: 'axe', 4: 'hammer' };

function gear(G, d, set, weapon = 'sword') {
  const p = G.profile, rng = G.rng;
  const par = PAR(d); applyParMeta(p, d);
  const add = spec => { const it = makeItem(p, rng, { r: par.r, L: d, ...spec }); it.isNew = false; it.emp = spec.slot === 'weapon' ? par.emp : Math.round(par.emp / 2); p.items.push(it); return it; };
  p.items = [];
  p.equip = { weapon: null, helm: null, chest: null, gloves: null, boots: null, charm: null };
  p.equip.weapon = add({ slot: 'weapon', type: weapon }).id;
  for (const slot of ['helm', 'chest', 'gloves', 'boots']) p.equip[slot] = add({ slot, set }).id;
  p.skills = ['mend', 'zap', 'smash', null];
  G.recalc(); G.p.hp = G.st.maxHp;
}
export function enter(G, biome, room, type, bossId) {
  G.profile.best.biome = Math.max(G.profile.best.biome, biome);
  G.profile.level = PAR(biome * 12).level;
  gear(G, (biome - 1) * 12 + room, SETS_A[biome] || 'broodweave', WEAPON_A[biome]);
  G.startRun({ room, type, biome, boons: { whetstone: 2 }, history: [] });
  if (bossId) { G.biome = { ...G.biome, boss: bossId, mini: bossId }; G.enterRoom(room, type); }
  G.events.length = 0;
}

// let hit flashes, banners and frenzy fade so the still shows the art and the mechanic, not the bot
function calm(G, simulate) { G.p.frenzy = 0; G.p.frenzyT = 0; simulate(75, g => { g.p.frenzy = 0; g.p.frenzyT = 0; g.enemies.forEach(e => { if (!e.object) e.timer = Math.max(e.timer, 1.5); }); }); }

A.demos = A.demos || {};
const D = A.demos;
const scene = (biome, kind) => env => {
  const { G, simulate, botTap } = env;
  const room = kind === 'boss' ? 12 : kind === 'mini' ? 6 : 4;
  enter(G, biome, room, kind);
  if (kind === 'fight') {
    simulate(70);
    const roster = (BIOMES[biome].pool.map(x => x[0]).filter((v, i, a) => a.indexOf(v) === i)).slice(0, 4);
    G.run.waves[0] = roster.map(id => ({ id }));
    G.enemies = []; G.spawnWave(0);
    simulate(110);
    G.enemies.forEach(e => { e.timer = Math.max(e.timer, 6); });
    G.p.target = G.enemies.find(e => !e.object && !e.dead)?.uid;
  } else {
    simulate(4.4 * 60);
    simulate(60 * (+new URLSearchParams(location.search).get('t') || 6), (g, i) => { if (i % 20 === 0) botTap(g); });
    calm(G, simulate);
  }
};
for (const b of [2, 3, 4]) for (const k of ['fight', 'mini', 'boss']) D[`a${b}-${k}`] = scene(b, k);
// crowd-<biome>: the 4 widest enemies of a biome in one wave (max on-screen spread check for the 1.25x enemy size)
for (let b = 1; b <= 8; b++) D[`crowd-${b}`] = ({ G, simulate }) => {
  enter(G, b, 4, 'fight'); simulate(70);
  const wid = id => compile(ENEMY[ENEMIES[id]?.sprite] || ENEMY.rat).width;
  const ids = BIOMES[b].pool.map(x => x[0]).filter((v, i, a) => a.indexOf(v) === i && !ENEMIES[v]?.object).sort((x, y) => wid(y) - wid(x));
  const pick = ids.slice(0, 4); while (pick.length < 4) pick.push(pick[0]);
  G.run.waves[0] = pick.map(id => ({ id }));
  G.enemies = []; G.spawnWave(0);
  simulate(150, g => g.enemies.forEach(e => { e.timer = 9; }));
  G.p.target = G.enemies.find(e => !e.object && !e.dead)?.uid;
};

for (const id of ['obelisk', 'owl', 'phantomking', 'beehive', 'orbman', 'matriarch'])
  D[`bosses-a-${id}`] = env => {
    const { G, simulate, botTap } = env;
    enter(G, 2, 12, 'boss', id);
    simulate(4.4 * 60);
    simulate(60 * (+new URLSearchParams(location.search).get('t') || 7), (g, i) => { if (i % 22 === 0) botTap(g); });
    calm(G, simulate);
  };

// Contact sheet of everything pack A registered (screenshots / review)
const R = RAMPS;
D['sheet-a'] = env => {
  const { G, simulate } = env;
  enter(G, 2, 4, 'fight'); simulate(30);
  const ids = (new URLSearchParams(location.search).get('ids') || '').split(',').filter(Boolean);
  const list = ids.length ? ids : ['spider', 'sporepuff', 'mimic', 'druid', 'bee', 'sporeshroom', 'broodmother', 'skeleton', 'zombie', 'crow', 'vampire', 'banshee', 'skeletongang', 'lich', 'minegoblin', 'clanker', 'trap', 'magicpot', 'orc', 'joker', 'saboteur', 'boulder', 'obelisk', 'owl', 'phantomking', 'beehive', 'orbman', 'matriarch'];
  const { FIELD_OVERLAYS } = A.fight || {};
  A.sheetA = list;
};

// biome start transition (title -> stairs -> room 1) for stair-style review: ?demo=a2-start (capture.sh)
for (const b of [2, 3, 4]) D[`a${b}-start`] = env => {
  const { G, A: _A } = env; G.profile.best.biome = b; G.profile.best.room = 0;
  A.capHook = f => { if (f === 10) G.startRun(null, { descend: true, biome: b }); };
};
// two-door variant review: ?demo=a2-doors2
for (const b of [2, 3, 4]) D[`a${b}-doors`] = env => {
  const { G, simulate } = env;
  enter(G, b, 3, 'fight'); simulate(40); G.enemies.forEach(e => C.killEnemy(G, e)); simulate(150);
};

// the two-door background variant: ?demo=a2-bg2 (wraps the generator so the next room is built with doors: 2)
import { BACKGROUNDS } from '../../gfx/bg.js';
for (const [b, name] of [[2, 'grotto'], [3, 'crypt'], [4, 'mines']]) D[`a${b}-bg2`] = env => {
  const { G, simulate } = env;
  const orig = BACKGROUNDS[name];
  BACKGROUNDS[name] = (W, L, seed, o) => orig(W, L, seed, { ...o, doors: 2 });
  enter(G, b, 3, 'fight'); simulate(60);
};

// GIF scenes (tools/capture.sh): the bot fights live while frames are captured. ?demo=gif-lich | gif-owl
for (const [name, id, mult] of [['gif-lich', 'lich', 3.2], ['gif-owl', 'owl', 2]])
  D[name] = env => {
    const { G, simulate, botTap } = env;
    enter(G, 3, 12, 'boss', id);
    simulate(4.0 * 60 - 20);
    G.st.D *= mult; G.p.hp = G.st.maxHp = G.st.maxHp * 4;
    A.capHook = f => {
      G.p.frenzy = Math.min(G.p.frenzy, 2);
      const jar = G.enemies.find(e => !e.dead && e.object);
      if (jar && f % 5 === 0) C.tapEnemy(G, jar.uid); else if (f % 7 === 0) botTap(G);
    };
  };
