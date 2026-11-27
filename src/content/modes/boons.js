// Extra boons (DESIGN §18): Greed Incarnate, Lucky Descent, Overflow, Unbreakable, Golden Greed (capped),
// Phoenix Heart. Plus the Cursed Altar curses (max 0: never offered; the altar adds them directly).
import { registerBoon, onSim, HOOKS } from '../../data/registry.js';
import { SCALE } from '../../data/balance.js';
import { RUNFLOW } from '../../sim/runflow.js';
import * as C from '../../sim/combat.js';
import { goldUnit, bestD } from './common.js';

const B = (id, name, r, icon, desc, stats = {}, extra = {}) => registerBoon({ id, name, r, icon, desc, stats, ...extra });
B('greedinc', 'Greed Incarnate', 1, 'coin', '+40% gold, -15% XP', { goldPct: 0.4, xpPct: -0.15 });
B('luckydescent', 'Lucky Descent', 2, 'chestSmall', 'Better item and chest rarity', { luck: 0.3 });
B('overflow', 'Overflow', 3, 'coin', 'Kills also give gold = 50% of their XP', {}, { flag: 'overflow' });
B('unbreakable', 'Unbreakable', 3, 'shield', 'No hit takes more than 15% max HP', {}, { flag: 'unbreakable' });
B('goldengreed', 'Golden Greed', 3, 'coin', '+1% dmg per gold stack held (max +60%)', {}, { flag: 'goldengreed' });
B('phoenixheart', 'Phoenix Heart', 4, 'flame', 'Revive twice at 40% HP in a burst of fire', {}, { flag: 'phoenixheart' });

// curses: negative boons for the rest of the biome (Cursed Altar)
export const CURSES = ['curse_frail', 'curse_brittle', 'curse_slow', 'curse_poor', 'curse_dull'];
B('curse_frail', 'Curse: Frail', 0, 'skull', '-25% max HP', { hpPct: -0.25 }, { max: 0, curse: true });
B('curse_brittle', 'Curse: Brittle', 0, 'skull', '+25% damage taken', { taken: 0.25 }, { max: 0, curse: true });
B('curse_slow', 'Curse: Leaden', 0, 'skull', '+20% weapon cooldown', { wcd: -0.2 }, { max: 0, curse: true });
B('curse_poor', 'Curse: Pauper', 0, 'skull', '-40% gold', { goldPct: -0.4 }, { max: 0, curse: true });
B('curse_dull', 'Curse: Dull Blade', 0, 'skull', '-20% damage', { dmgPct: -0.2 }, { max: 0, curse: true });

// Golden Greed: +1% damage per "gold stack" (25 kill-gold units at your best depth) held, capped at +60%
export const goldenGreedBonus = G => Math.min(0.6, Math.floor(G.profile.gold / (goldUnit(bestD(G.profile)) * 25)) * 0.01);

// Overflow: kills pay gold = 50% of their XP
onSim((G, ev) => {
  if (ev.type !== 'kill' || !G.st?.flags?.overflow || !G.run || ev.object || ev.poof) return;
  const e = ev.e;
  if (!e || e.noReward || e.object) return;
  const kx = e.boss ? 20 : e.mini ? 10 : e.elite ? 3 : 1;
  const xp = SCALE.enemyXp(G.d) * (e.def?.xp ?? 1) * kx * (1 + G.st.xpPct) * (1 + G.st.xpMult);
  G.gainGold(xp * 0.5, e, true);
});

// Phoenix Heart: called by game.onDeath through RUNFLOW.revive (before the run ends)
RUNFLOW.revive = G => {
  const n = G.st?.flags?.phoenixheart, p = G.p;
  if (!n || (p.phoenixHeart || 0) >= 2 * n) return false;
  p.phoenixHeart = (p.phoenixHeart || 0) + 1;
  p.dead = false; p.hp = G.st.maxHp * 0.4; p.immortalT = Math.max(p.immortalT || 0, 1.5);
  for (const e of C.fighters(G)) {
    if (e.boss || e.mini) C.dealDamage(G, e, e.hpMax * 0.1, { kind: 'skill' });
    else C.killEnemy(G, e);
  }
  G.emit('revive', { text: 'PHOENIX HEART' });
  G.emit('phoenixheart', {});
  return true;
};

// Unbreakable cap (part of the modes hurt hook, see belt.js) — exported for it
export function unbreakableCap(G, raw) {
  if (!G.st?.flags?.unbreakable) return raw;
  const k = Math.max(0.1, (1 - G.st.drTotal) * (1 + G.st.taken));
  return Math.min(raw, G.st.maxHp * 0.15 / k);
}
void HOOKS;
