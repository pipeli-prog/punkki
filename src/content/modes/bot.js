// Test-bot support for this pack's phases (tools/test.mjs bot() delegates here): resolves events with simulated
// minigame results, shops at the merchant, leaves rift summaries, uses belt items in fights.
import { eventAct, EVENTS } from './events.js';
import { buyGood, leaveMerchant, useSkip } from './merchant.js';
import { useConsumable, CONSUMABLES } from './belt.js';
import { riftLeave } from './rifts.js';
import { M } from './common.js';

export function modesBot(G) {
  const run = G.run;
  if (run.phase === 'event') {
    const ev = run.ev, evs = run.evs || {}, r = G.rng;
    if (evs.step === 'result') return eventAct(G, 'finish');
    switch (ev) {
      case 'fountain': return eventAct(G, G.p.hp < G.st.maxHp * 0.6 ? 'drink' : 'offer');
      case 'altar': return eventAct(G, r() < 0.5 ? 'curse' : 'leave');
      case 'gambler':
        if (evs.step === 'cups') { const wins = r() < 0.5 ? r.int(1, 3) : 0; return eventAct(G, 'cups', { ok: wins > 0, wins, payout: wins ? evs.stake * 2 ** wins : 0 }); }
        return eventAct(G, 'bet', 0) || eventAct(G, 'leave');
      case 'lockpick': { const t = r.int(0, 2); return eventAct(G, 'lockpick', { ok: r() < 0.7, size: [2, 3, 4][t], tier: t, mistakes: r.int(0, 2) }); }
      case 'conduit': { const hits = r.int(0, 12); return eventAct(G, 'conduit', { ok: true, hits, tier: hits >= 12 ? 5 : Math.min(4, Math.floor(hits / 2)) }); }
      case 'rocks': return eventAct(G, 'rocks', { ok: true, smashed: r.int(5, 14), landed: r.int(0, 3), total: 16 });
      default: return eventAct(G, 'leave');
    }
  }
  if (run.phase === 'merchant') {
    const st = M(G.profile).merchant.stock;
    st.forEach((s, i) => { if (!s.sold && G.rng() < 0.5) buyGood(G, i); });
    return leaveMerchant(G);
  }
  if (run.phase === 'doors' && M(G.profile).skips > 0 && G.rng() < 0.3 && useSkip(G)) return true;
  if (run.phase === 'riftdone') return riftLeave(G);
  if (run.phase === 'fight' && G.rng() < 0.002) {
    const belt = M(G.profile).belt, i = belt.findIndex(Boolean);
    if (i >= 0) return useConsumable(G, i);
  }
  return false;
}
export const MODES_PHASES = new Set(['event', 'merchant', 'riftdone']);
void EVENTS; void CONSUMABLES;
