// Meta systems (sim side, DOM-free): imported once from src/content/index.js, so tests and the economy sim see them.
import './effects.js';      // first: registers extra mods/charms before anything rolls items
import './skills.js';
import './state.js';
import { onSim } from '../data/registry.js';
import { claimableCount } from './achievements.js';

// "achievement ready" toast whenever a new stage becomes claimable (checked at room clears and saves)
onSim((G, ev) => {
  if (ev.type !== 'clear' && ev.type !== 'victory' && ev.type !== 'level') return;
  const pr = G.profile, n = claimableCount(pr);
  if (n > (pr.meta.claimSeen || 0)) G.emit('toast', { icon: 'trophy', text: n > 1 ? `${n} ACHIEVEMENTS TO CLAIM` : 'ACHIEVEMENT UNLOCKED!', pri: 3, col: '#ffe58a' });
  pr.meta.claimSeen = n;
});
