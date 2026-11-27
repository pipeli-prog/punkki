// Shared helpers for content pack A (biomes 2-4 + rift bosses), sim side (DOM-free).
// Hazards are real simulation objects (tap-to-defuse enemies with a fuse), never DOM: they live in G.enemies,
// tick on the one sim clock, and are cleared when the room ends.
import * as C from '../../sim/combat.js';
import { SCALE } from '../../data/balance.js';
import { ENEMIES } from '../../data/enemies.js';

export const alive = G => G.enemies.filter(e => !e.dead);
export const count = (G, id) => G.enemies.filter(e => !e.dead && e.id === id).length;
export const foes = G => G.enemies.filter(e => !e.dead && !e.object);

// % of max HP the player loses, through the normal pipeline (block / parry / dodge / DR still apply unless unblockable)
export function harm(G, src, frac, kind = {}) {
  C.hurtPlayer(G, src, G.st.maxHp * frac, { name: kind.name || 'BLAST', mult: 1, cost: kind.cost || 1, windup: 0, unblockable: kind.unblockable ?? true, ...kind });
}

// Generic hazard object: { taps, fuse } + boom(G, e) on expiry + defuse(G, e) when tapped to death.
export function hazard(def) {
  return {
    object: true, noBars: true, hazard: true,
    objStep(G, e, dt) {
      e.fuse -= dt;
      if (e.fuse <= 0 && !e.dead) {
        e.dead = true;
        G.emit('kill', { uid: e.uid, e, object: true, poof: true });
        G.emit('hazard', { kind: 'boom', hid: e.id, uid: e.uid, x: e.x, y: e.y });
        e.def.boom?.(G, e);
      }
    },
    onTapKill(G, e) {
      G.emit('hazard', { kind: 'defuse', hid: e.id, uid: e.uid, x: e.x, y: e.y });
      e.def.defuse?.(G, e);
    },
    ...def,
  };
}

// Spawn a hazard near a preferred spot; it never pays rewards and never counts as a kill for the bounty board.
export function spawnHazard(G, id, pref, extra = {}) {
  const e = C.spawnEnemy(G, id, { pref, noReward: true, ...extra });
  e.hazard = true;
  e.fuse = ENEMIES[id].fuse;
  G.emit('hazard', { kind: 'spawn', hid: id, uid: e.uid, x: e.x, y: e.y });
  return e;
}

// A summoned minion: capped, flagged as minion (no loot, reduced pay is set by the enemy def).
export function summon(G, id, n, cap, prefs = []) {
  const have = G.enemies.filter(x => !x.dead && x.id === id).length;
  const k = Math.max(0, Math.min(n, cap - have));
  for (let i = 0; i < k; i++) C.spawnEnemy(G, id, { minion: true, noReward: false, delay: 0.5, pref: prefs[i % Math.max(1, prefs.length)] });
  return k;
}

// A boss shows a stacking effect in its bar tag
export const setTag = (e, text, col) => { e.tag = text; e.tagCol = col; };

export const gold = (G, mult, src) => G.gainGold(SCALE.enemyGold(G.d) * mult, src);

// Telegraphed special: runs fn when the timer fires; returns true if a special is currently charging.
// e.special = { name, t, max, fn } — the view draws the bar over the boss (see common-a/view.js).
export function charge(G, e, name, time, fn, col) {
  e.special = { name, t: time, max: time, fn, col };
  G.emit('special', { uid: e.uid, name, time });
}
export function stepSpecial(G, e, dt) {
  const s = e.special;
  if (!s) return false;
  if (e.st.stun > 0 || e.st.freeze > 0) { s.t = Math.min(s.max, s.t + dt * 0.5); return true; } // stun/freeze stall it
  s.t -= dt;
  if (s.t <= 0) { e.special = null; s.fn(G, e); }
  return true;
}

// def.onLand(G, e, ev): runs when this enemy's attack actually lands on the player (not blocked / dodged).
import { onSim } from '../../data/registry.js';
onSim((G, ev) => {
  if (ev.type !== 'phit' || ev.uid == null || ev.dot || ev.immune) return;
  const e = G.enemies.find(x => x.uid === ev.uid);
  if (e?.def.onLand) e.def.onLand(G, e, ev);
});

// Balance pass (tools/test-a.mjs): scale the HP of a pack's enemies so room times hit DESIGN §3 targets.
export const TUNE = { normal: 1.4, mini: 2.8, boss: 2.7, atkNormal: 1.5, atkMini: 1.6, atkBoss: 1.7 };
export function tune(ids, adj = {}) {
  for (const id of ids) {
    const d = ENEMIES[id];
    if (!d || d.object || d._tuned) continue;
    d.hp *= (d.boss ? TUNE.boss : d.mini ? TUNE.mini : TUNE.normal) * (adj[id] ?? 1);
    if (d.atk) d.atk *= d.boss ? TUNE.atkBoss : d.mini ? TUNE.atkMini : TUNE.atkNormal;
    d._tuned = true;
  }
}
