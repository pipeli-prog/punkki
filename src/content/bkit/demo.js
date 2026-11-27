// Demo scenes for content pack B (screenshots / frame capture): ?demo=b5-fight, b5-mini, b5-boss ... b8-*, abyss, bosses-b-<id>, sheet-b
// Registered on A.demos; main.js setupDemo calls A.demos[name](env) for scenes it does not know.
import { A } from '../../ui/kit.js';
import { tapHazard } from '../../sim/hazards.js';
import { BIOMES, ABYSS } from '../../data/biomes.js';
import { ENEMIES } from '../../data/enemies.js';
import * as C from '../../sim/combat.js';
import { makeItem } from '../../sim/loot.js';
import { PAR, applyParMeta } from '../../data/balance.js';
import { ENEMY } from '../../art/sprites.js';
import { compile } from '../../gfx/sprite.js';
import { rect, text } from '../../ui/kit.js';
import { SETS } from '../../data/sets.js';

export const DEMO_BIOMES = { 5: 'frostborn', 6: 'tidecaller', 7: 'warplate', 8: 'voidwalker' };

// Put a running game into biome N, room `room`, `type`. Rebuilds the room under the new biome.
export function enterBiome(G, biome, room, type, { abyss, bossId } = {}) {
  G.startRun({ room, type, boons: { whetstone: 2, keenedge: 2 }, history: [] });
  G.run.biome = biome; G.biome = abyss || BIOMES[biome];
  if (bossId) G.biome = { ...G.biome, boss: bossId, mini: bossId };
  G.profile.level = Math.max(G.profile.level, PAR(biome * 12).level);
  G.recalc();
  G.enterRoom(room, type);
  G.events.length = 0;
}

export function gearUp(G, d, setId) {
  const p = G.profile, rng = G.rng;
  const par = PAR(d);
  p.level = Math.max(p.level, par.level); applyParMeta(p, d);
  const add = spec => { const it = makeItem(p, rng, { r: par.r, L: d, ...spec }); it.isNew = false; it.emp = spec.slot === 'weapon' ? par.emp : Math.round(par.emp / 2); p.items.push(it); return it; };
  p.items = p.items.filter(i => false);
  const w = add({ slot: 'weapon', type: 'sword' }); p.equip.weapon = w.id;
  for (const slot of ['helm', 'chest', 'gloves', 'boots']) { const it = add({ slot, set: setId }); p.equip[slot] = it.id; }
  G.recalc(); G.p.hp = G.st.maxHp;
}

A.demos = A.demos || {};
// where the screenshot should catch each boss: HP fraction that shows its signature mechanic
const SHOW_AT = { giantbat: 0.7, shadowstalker: 0.62, stormeagle: 0.64, eyestorm: 0.62, chimera: 0.5, swampking: 0.5, phoenix: 0.62, warlord: 0.6, possessedknight: 0.6, dragon: 0.45, hydra: 0.55, colossus: 0.8, frostwraith: 0.8, singularitycore: 0.7, ratking: 0.6 };
// a demo player: taps hazards first, then the target; blocks when a wind-up is about to land
export function demoBot(g, i, every = 12) {
  if (i % every) return;
  const hz = (g.hazards || []).filter(h => h.taps > 0 && !h.dead).sort((a, b) => a.t - b.t)[0];
  if (hz) { tapHazard(g, hz.id); return; }
  const obj = g.enemies.find(e => e.object && !e.dead);
  const f = g.enemies.filter(e => !e.dead && !e.object && !e.hidden && !e.untargetable);
  const t = obj || f.find(e => e.uid === g.p.target) || f[0];
  g.demoN = (g.demoN || 0) + 1;
  if (t && (!(t.boss || t.mini) || g.demoN % 5 === 0)) C.tapEnemy(g, t.uid);   // bosses: tap rarely so the sprite is not white-flashed in screenshots
}
export function playBoss(env, until = null) {
  const { G, simulate } = env;
  const b = G.enemies.find(e => e.boss || e.mini);
  if (b) { b.hpMax *= 30; b.hp = b.hpMax * (SHOW_AT[b.id] || 0.7); G.p.hp = G.st.maxHp; }
  const catchIt = until || ((g) => g.enemies.some(e => !e.dead && e.state === 'windup' && e.kind?.name && e.wind < e.windMax * 0.55));
  simulate(60 * 40, (g, i) => { demoBot(g, i, 14); if (g.p.hp < g.st.maxHp * 0.5) g.p.hp = g.st.maxHp; }, (g, i) => i > 150 && catchIt(g));
  simulate(2);
}
const D = A.demos;
const sceneFor = (biome, kind) => env => {
  const { G, simulate, botTap } = env;
  const set = DEMO_BIOMES[biome];
  const d0 = (biome - 1) * 12;
  const room = kind === 'boss' ? 12 : kind === 'mini' ? 6 : 4;
  G.profile.skills = ['mend', 'zap', 'smash', null];
  gearUp(G, d0 + room, set);
  enterBiome(G, biome, room, kind === 'fight' ? 'fight' : kind);
  simulate(Math.ceil((kind === 'fight' ? 1.2 : 4.4) * 60));
  if (kind === 'fight') {
    G.enemies.forEach(e => { e.timer = Math.max(e.timer, 6); });
    simulate(120);
    G.p.target = G.enemies.find(e => !e.object && !e.dead)?.uid;
  } else playBoss(env);
};
for (const b of [5, 6, 7, 8]) for (const k of ['fight', 'mini', 'boss']) D[`b${b}-${k}`] = sceneFor(b, k);

// Sprite sheet: ?demo=sheet-b&ids=a,b,c (default: every sprite registered by pack B) -> 2 columns of sprites on a dark card.
import { FIELD_OVERLAYS } from '../../ui/fight.js';
import { INK } from '../../gfx/palette.js';
D['sheet-b'] = env => {
  enterBiome(env.G, 5, 4, 'fight'); env.simulate(150);
  const q = new URLSearchParams(location.search), ids = (q.get('ids') || '').split(',').filter(Boolean);
  const names = ids.length ? ids : Object.keys(ENEMY).filter(k => (globalThis.__packB || []).includes(k));
  const page = +(q.get('page') || 0), per = +(q.get('per') || 8);
  FIELD_OVERLAYS.push(ctx => {
    ctx.fillStyle = '#17121f'; ctx.fillRect(0, 0, A.W, A.L.PANEL);
    let x = 4, y = 34, rowH = 0;
    for (const n of names.slice(page * per, page * per + per)) {
      const c = compile(ENEMY[n]);
      const sc = c.height > 24 || c.width > 30 ? 1 : 2;
      const w = c.width * sc, h = c.height * sc;
      if (x + Math.max(w, 36) > A.W - 4) { x = 4; y += rowH + 10; rowH = 0; }
      ctx.drawImage(c, x, y, w, h);
      text(n, x, y + h + 1, '#c8c0c0', { outline: false });
      x += Math.max(w, 36) + 6; rowH = Math.max(rowH, h + 8);
    }
  });
};

// ---- Abyss and rift-boss scenes (demo only: the Abyss is mapped to biome slot 9 here)
const BOSSES_B = ['shadowstalker', 'stormeagle', 'eyestorm', 'chimera', 'swampking', 'phoenix'];
function abyssScene(kind, bossId, depth = 60) {
  return env => {
    const { G, simulate, botTap } = env;
    BIOMES[9] = { ...ABYSS, boss: bossId || 'singularitycore', mini: 'colossus', pool: ABYSS.pool, elites: ABYSS.elites };
    ABYSS.depth = depth;
    G.profile.skills = ['mend', 'zap', 'smash', null];
    const room = kind === 'boss' ? 12 : 4;
    gearUp(G, 96 + room, 'phoenix');
    G.startRun({ room, type: kind, boons: { whetstone: 2, keenedge: 2 }, history: [] });
    G.run.biome = 9; G.biome = BIOMES[9];
    G.profile.level = 60; G.recalc(); G.enterRoom(room, kind); G.events.length = 0;
    simulate(Math.ceil((kind === 'boss' ? 4.4 : 1.4) * 60));
    if (kind === 'fight') { G.enemies.forEach(e => { e.timer = Math.max(e.timer, 6); }); simulate(120); }
    else playBoss(env);
  };
}
D['abyss'] = abyssScene('fight', null, 18); D['abyss-deep'] = abyssScene('fight', null, 100);
for (const id of BOSSES_B) D['bb-' + id] = abyssScene('boss', id, 30);
D['bb-core'] = abyssScene('boss', 'singularitycore', 30);

// Background check: ?demo=bgdoors&n=1|2 -> the 4 biome backgrounds + Abyss at half size (door count n)
import { makeBackground } from '../../gfx/bg.js';
D['bgdoors'] = env => {
  enterBiome(env.G, 5, 4, 'fight'); env.simulate(100);
  const n = +(new URLSearchParams(location.search).get('n') || 1);
  BIOMES[9] = { ...ABYSS };
  FIELD_OVERLAYS.push(ctx => {
    ctx.fillStyle = '#17121f'; ctx.fillRect(0, 0, A.W, A.L.PANEL);
    const list = [5, 6, 7, 8, 9];
    list.forEach((b, i) => {
      const c = makeBackground(b, A.W, A.L, 11 + i, { doors: n, depth: 20 });
      const w = A.W / 2 - 3, h = c.height * (w / c.width), x = (i % 2) * (A.W / 2) + 1, y = 28 + Math.floor(i / 2) * (h + 3);
      ctx.drawImage(c, x, y, w, h);
    });
  });
};

// GIF scene: Infernal Warlord fire shower, the player hurls meteors back (tap) and breaks the fire shield. capture.sh gif-warlord ...
D['gif-warlord'] = env => {
  const { G, simulate } = env;
  G.profile.skills = ['mend', 'zap', 'smash', null];
  gearUp(G, 7 * 12 + 12, 'warplate');
  enterBiome(G, 7, 12, 'boss');
  simulate(60 * 4.4);
  const b = G.enemies.find(e => e.boss);
  b.hpMax *= 40; b.hp = b.hpMax * 0.64; G.p.hp = G.st.maxHp; b.phase = 1; b.seenPh = 1; b.tm = { shower: 0.4, shield: 4.5 };
  A.capHook = f => {
    const hz = (G.hazards || []).filter(h => h.taps > 0 && !h.dead).sort((a, b) => a.t - b.t)[0];
    if (hz && f % 14 === 0 && hz.max - hz.t > 0.9) tapHazard(G, hz.id);
    else if (f % 70 === 0) C.tapEnemy(G, b.uid);
    if (f % 40 === 0) G.p.hp = Math.max(G.p.hp, G.st.maxHp * 0.6);
    const danger = G.enemies.find(e => e.state === 'windup' && e.wind < 0.2 && !e.kind?.unblockable);
    if (danger && !G.p.holding) C.shieldDown(G); else if (!danger && G.p.holding && G.time - G.p.holdStart > 0.3) C.shieldUp(G);
  };
};
