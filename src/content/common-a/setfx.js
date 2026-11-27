// Set signature behaviours for sets 2-4 (sim side). Sets declare a `flag` (stats.js turns it on at 2/4 pieces);
// this file listens to sim events (onSim) and applies the effect. Everything is capped and per-room limited.
import { onSim } from '../../data/registry.js';
import * as C from '../../sim/combat.js';

const foesOf = G => G.enemies.filter(e => !e.dead && !e.object);

// ---- Sapper's Gear: bombs
export function sapperBomb(G, at, depth = 0, mult = 1.5) {
  const f = G.st.flags;
  G.emit('bomb', { x: at.x, y: at.y });
  const victims = foesOf(G).filter(e => Math.hypot((e.x - at.x) * 1.3, e.y - at.y) < 0.55 || e === at);
  for (const e of victims) {
    const wasRock = e.def.rock;
    C.dealDamage(G, e, G.st.D * mult, { kind: 'skill', breaks: true });
    if (e.dead && f.demolition && depth < 3 && !wasRock) G.after(0.25 + depth * 0.1, () => sapperBomb(G, e, depth + 1, mult * 0.8));
  }
  if (f.demolition) for (const o of G.enemies) if (!o.dead && o.def.rock && Math.hypot((o.x - at.x) * 1.3, o.y - at.y) < 0.6) { o.hp = 0; o.dead = true; o.def.onTapKill?.(G, o); G.emit('kill', { uid: o.uid, e: o, object: true }); }
}

onSim((G, ev) => {
  const f = G.st?.flags;
  switch (ev.type) {
    case 'room': if (G.p) G.p.undyingUsed = false; break;
    case 'swing': {
      if (f?.sapbomb && G.p.hits % 10 === 0) { const t = G.enemies.find(e => e.uid === ev.uid); if (t) sapperBomb(G, t); }
      break;
    }
    case 'kill': {
      const e = ev.e;
      if (!e || e.object || ev.poof) break;
      if (G.st.eliteBomb && e.elite) sapperBomb(G, e, 0, 1.0 + G.st.eliteBomb);
      if (f?.poisonspread && e.st.poison > 0) for (const o of foesOf(G)) if (o !== e) C.poison(G, o, Math.max(1, Math.ceil(e.st.poison / 2)));
      break;
    }
    case 'dmg': {
      if (!f?.broodqueen) break;
      const e = G.enemies.find(x => x.uid === ev.uid);
      if (e && !e.dead && e.st.poison >= 10 && !e.burstDone && G.allies.length < 8) {
        e.burstDone = true; e.st.poison = 0;
        for (let i = 0; i < 3; i++) G.allies.push({ uid: ++G.uidSeq, t: 8, atkT: 0.3 + i * 0.25, x: Math.min(0.9, Math.max(0.1, e.x + (i - 1) * 0.12)), y: 0.97, hop: 0, sprite: 'spiderling' });
        G.emit('toast', { icon: 'skull', text: 'BROOD QUEEN!', pri: 3 });
        G.emit('broodburst', { x: e.x, y: e.y });
      }
      break;
    }
    case 'undying': {
      G.allies.push({ uid: ++G.uidSeq, t: 12, atkT: 0.4, x: 0.5, y: 0.97, hop: 0, sprite: 'skeleton' });
      break;
    }
  }
});
