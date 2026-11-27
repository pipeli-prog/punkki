// Simulation-driven hazards (bolts, meteors, falling things). Never DOM, never cancelled by a redraw.
// A hazard: { id, type, x, y (field 0..1), t (s left), max, tap (taps to defuse, 0 = untappable), src (enemy uid),
//   dmg (raw), name, noBlock?, onHit(G,h,src), onLand(G,h,src), onDefuse(G,h,src) }
import { hurtPlayer } from './combat.js';

export function addHazard(G, h) {
  const o = { id: ++G.uidSeq, max: h.t, taps: h.tap || 0, born: G.time, ...h };
  (G.hazards ||= []).push(o);
  G.emit('hazard', { id: o.id, htype: o.type });
  return o;
}
export function stepHazards(G, dt) {
  const list = G.hazards;
  if (!list || !list.length) return;
  for (const h of list) {
    if (h.dead) continue;
    h.t -= dt;
    if (h.t > 0) continue;
    h.dead = true;
    const live = G.enemies.find(x => x.uid === h.src && !x.dead);
    const src = live || { uid: h.src, atk: 0, st: {}, def: {}, dead: true };
    G.emit('hazardLand', { id: h.id, htype: h.type, x: h.x, y: h.y });
    if (h.dmg) {
      const hit = hurtPlayer(G, live || null, h.dmg, { name: h.name, unblockable: !!h.noBlock, cost: h.cost || 1, heavy: !!h.heavy });
      if (hit && h.onHit) h.onHit(G, h, src);
    }
    h.onLand?.(G, h, src);
  }
  G.hazards = list.filter(h => !h.dead);
}
export function tapHazard(G, id) {
  const h = G.hazards?.find(x => x.id === id && !x.dead);
  if (!h || !h.taps || G.run?.phase !== 'fight' || G.p.dead) return false;
  h.taps--; h.hitT = G.time;
  G.emit('hazardTap', { id: h.id, x: h.x, y: h.y });
  if (h.taps <= 0) {
    h.dead = true;
    G.emit('hazardDefuse', { id: h.id, htype: h.type, x: h.x, y: h.y });
    h.onDefuse?.(G, h, G.enemies.find(x => x.uid === h.src && !x.dead));
  }
  return true;
}
