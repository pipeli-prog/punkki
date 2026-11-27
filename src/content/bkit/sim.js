// Shared sim helpers for content pack B (biomes 5-8, Abyss, rift bosses B). DOM-free.
// Rules every B enemy follows (reference/PROBLEMS.md): every special is telegraphed (wind-up bar + name), can be countered
// (stun / freeze / kill interrupts it, block / parry where it is blockable), summons are capped, hazards are simulation
// objects (src/sim/hazards.js), and nothing locks the player's offence for more than a few seconds.
import * as C from '../../sim/combat.js';
import { addHazard } from '../../sim/hazards.js';
import { registerEnemies } from '../../data/enemies.js';

export { addHazard };
export const foes = G => G.enemies.filter(e => !e.dead && !e.object);
export const others = (G, e) => foes(G).filter(x => x !== e && !x.minionOf);
export const count = (G, id) => G.enemies.filter(x => !x.dead && x.id === id).length;
export const alive = G => G.enemies.filter(e => !e.dead);
export const ready = e => e.state === 'idle' && !(e.st.stun > 0) && !(e.st.freeze > 0) && !e.dead;
export const hpFrac = e => e.hp / e.hpMax;

// periodic timer on an enemy: tick(e, 'key', dt, period, fn, first). fn returns false to retry in 0.4 s.
export function tick(e, key, dt, period, fn, first = period * 0.6) {
  const t = (e.tm ||= {});
  if (t[key] === undefined) t[key] = first;
  t[key] -= dt;
  if (t[key] > 0) return;
  t[key] = fn() === false ? 0.4 : period;
}
export const special = (G, e, kind) => C.startSpecial(G, e, kind);
// % of max HP through the normal pipeline (block / parry / dodge still apply unless kind.unblockable)
export function harm(G, src, frac, kind = {}) {
  return C.hurtPlayer(G, src, G.st.maxHp * frac, { name: kind.name || 'HIT', mult: 1, cost: 1, windup: 0, ...kind });
}
// cooldown penalty that is capped: pushes every skill cooldown up to at least `frac` of its base, weapon swing +t
export function chill(G, { weapon = 0, skills = 0 } = {}) {
  const p = G.p;
  if (weapon) p.cdLeft = Math.max(p.cdLeft, weapon);
  if (skills) for (let i = 0; i < 4; i++) if (G.profile.skills[i]) p.skillCd[i] = Math.max(p.skillCd[i], skills);
  G.emit('chilled', {});
}
export function swapPos(a, b) { [a.x, b.x] = [b.x, a.x]; [a.y, b.y] = [b.y, a.y]; a.flip = a.x > 0.55; b.flip = b.x > 0.55; }
export const rpos = G => [G.rng.range(0.14, 0.86), G.rng.range(0.22, 0.9)];
export function heal(e, frac) { e.hp = Math.min(e.hpMax, e.hp + e.hpMax * frac); }
export function boom(G, e, text) { G.emit('say', { uid: e.uid, text }); }

// register enemies: add content-wide defaults (aura damage reduction from Totems/Wards)
export function reg(defs) {
  for (const d of Object.values(defs)) {
    const own = d.onDamage, ownAi = d.ai;
    d.ai = (G, e, dt) => { ownAi?.(G, e, dt); e.vis = e.hidden ? 0.07 : e.untargetable ? (e.visUntarget ?? 0.3) : 1; };
    d.onDamage = (G, e, dmg, o) => {
      if (e.auraUntil > G.time && !o.breaks) dmg *= e.auraMult || 0.8;
      return own ? (own(G, e, dmg, o) ?? dmg) : dmg;
    };
  }
  registerEnemies(defs);
}
