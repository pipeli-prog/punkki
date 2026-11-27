// Rare / epic enemy variants (DESIGN §18) as a generic modifier on any registered enemy, plus the Shiny Hunter
// extras (⭐ legend: support summons, toggle). Rare 5% (+0.05%/room index), epic 1% (+0.03%/room index):
// ×2.5 / ×5 HP, ×1.5 / ×2 damage, an aura, ×2 / ×3 kill rewards and a rift-key chance (Cartographer doubles).
import { onSim } from '../../data/registry.js';
import { SCALE } from '../../data/balance.js';
import { BIOMES } from '../../data/biomes.js';
import { ENEMIES } from '../../data/enemies.js';
import { RUNFLOW } from '../../sim/runflow.js';
import * as C from '../../sim/combat.js';
import { M, ws } from './common.js';
import { giveRiftKey } from './rifts.js';

export const VARIANT = {
  rare: { hp: 2.5, atk: 1.5, reward: 2, base: 0.05, perD: 0.0005, key: ['rare', 0.25] },
  epic: { hp: 5, atk: 2, reward: 3, base: 0.01, perD: 0.0003, key: ['epic', 0.33] },
};
const NEVER = new Set(['curse', 'totem', 'enchanter']); // V52: support click-kill enemies never get a rarity
export const shinyNeed = pr => (ws(pr, 'shiny') >= 2 ? 500 : 1000);

onSim((G, ev) => {
  const run = G.run;
  if (!run) return;
  if (ev.type === 'spawn') {
    const e = ev.e;
    if (!e || e.object || e.boss || e.mini || e.minion || e.noReward || e.hazard || e.def?.hazard || NEVER.has(e.id)) return;
    // Shiny Hunter toggle: the Workshop counter keeps running, but an OFF toggle suppresses the legend
    if (e.shiny && !M(G.profile).shiny.on) { e.shiny = false; e.elite = false; e.hp /= 10; e.hpMax /= 10; G.profile.meta.shinyKills = shinyNeed(G.profile) - 1; return; }
    if (e.shiny) { e.variant = 'shiny'; e.shinyT = 0; e.shinySummons = 0; e.atk *= 2; return; }
    if (e.elite || run.mode === 'rift' || !['fight', 'elite', 'wave'].includes(run.type)) return;
    const d = G.d, r = G.rng();
    const v = r < VARIANT.epic.base + VARIANT.epic.perD * d ? 'epic' : r < VARIANT.epic.base + VARIANT.epic.perD * d + VARIANT.rare.base + VARIANT.rare.perD * d ? 'rare' : null;
    if (!v) return;
    const V = VARIANT[v];
    e.variant = v; e.hp *= V.hp; e.hpMax *= V.hp; e.atk *= V.atk;
    G.emit('variant', { uid: e.uid, v });
  }
  if (ev.type === 'kill' && !ev.object && !ev.poof) {
    const e = ev.e;
    if (!e?.variant || e.noReward) return;
    if (e.variant === 'shiny') { G.emit('shinykill', { uid: e.uid }); return; } // rewards: src/meta/effects.js
    const V = VARIANT[e.variant], d = G.d;
    G.gainXp(SCALE.enemyXp(d) * (e.def.xp ?? 1) * (V.reward - 1));
    G.gainGold(SCALE.enemyGold(d) * (e.def.gold ?? 1) * (V.reward - 1), e);
    if (e.variant === 'epic' && G.rng() < 0.5) G.rollKillDrops(e);
    const [tier, p] = V.key;
    if (G.rng() < p * (ws(G.profile, 'cartographer') ? 2 : 1)) giveRiftKey(G, tier, 'variant');
  }
});

// ⭐ legend: 4 supports in its first 4 s, then 1 every 10 s (max 4 alive)
RUNFLOW.hooks.step.push((G, dt) => {
  for (const e of G.enemies) {
    if (e.variant !== 'shiny' || e.dead || C.entering(G, e)) continue;
    e.shinyT += dt;
    const alive = G.enemies.filter(x => !x.dead && x.shinyAdd).length;
    const due = e.shinyT < 4.5 ? Math.min(4, Math.floor(e.shinyT)) : 4 + Math.floor((e.shinyT - 4) / 10);
    if (e.shinySummons < due && alive < 4) {
      e.shinySummons++;
      const pool = (BIOMES[G.run.biome] || G.biome)?.pool?.map(p => p[0]).filter(id => ENEMIES[id] && !ENEMIES[id].object) || [e.id];
      const s = C.spawnEnemy(G, G.rng.pick(pool), { minion: true, delay: 0.3, pref: G.rng.pick([[0.2, 0.75], [0.8, 0.75], [0.3, 0.3], [0.7, 0.3]]) });
      s.shinyAdd = true;
      G.emit('summon', { uid: e.uid, n: 1 });
    }
  }
});
