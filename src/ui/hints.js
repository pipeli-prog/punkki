// First-time hints: one tiny card per system, shown once (profile.meta.hints), never during a fight wave, closed by
// a tap anywhere (profile.meta.hints.off from older saves still switches them off). checkHints() runs every frame from main.js.
import { RAMPS, INK, WHITE, UI } from '../gfx/palette.js';
import { A, rect, text, alpha, panel, region, fitText, icon, wrap } from './kit.js';
import { registerModal } from './screens/registry.js';
import { forge } from './screens/forge.js';
import { M } from '../content/modes/common.js';

const R = RAMPS;
export const HINTS = {
  boons: { icon: 'star', title: 'BOONS', text: 'PICK 1. LASTS THIS RUN.' },
  choice: { icon: 'arrow', title: 'TWO DOORS', text: 'SIGNS SHOW WHAT WAITS.' },
  event: { icon: 'question', title: 'EVENTS', text: 'NO FIGHT. LEAVE ANY TIME.' },
  merchant: { icon: 'bag', title: 'MERCHANT', text: 'HOLD A CARD TO BUY.' },
  belt: { icon: 'c_bomb', title: 'BELT', text: 'TAP A SLOT TO USE.' },
  shop: { icon: 'chest', title: 'SHOP', text: '1 IN 100: JACKPOT X3!' },
  map: { icon: 'scroll', title: 'MAP', text: 'REPLAY ANY BIOME.' },
  rifts: { icon: 'riftkey', title: 'RIFTS', text: 'HEAT = MORE LOOT.' },
  bounty: { icon: 'scroll', title: 'BOUNTIES', text: 'FILL A CARD, GET PAID.' },
  abyss: { icon: 'skull', title: 'ABYSS', text: 'ENDLESS. CHECKPOINT EVERY 12.' },
  workshop: { icon: 'hammer', title: 'WORKSHOP', text: 'PERMANENT UPGRADES.' },
  sets: { icon: 'crown', title: 'SETS', text: '2 OR 4 PIECES = BONUS.' },
  anvil: { icon: 'lock', title: 'ANVIL', text: 'BETTER RARITIES DEEPER DOWN.' },
};

const seen = () => ((A.game.profile.meta ||= {}).hints ||= {});
export function showHint(id) {
  const h = seen();
  if (h[id] || h.off || A.modal || !HINTS[id]) return false;
  h[id] = 1;
  A.hintId = id; A.modal = 'hint'; A.sfx('toast');
  A.save?.();
  return true;
}

// Which hint fits the current state (only calm moments: menus, boons, doors, events, merchant, room clear).
export function checkHints() {
  const G = A.game;
  if (!G || A.modal || A.demo || seen().off) return;
  const run = G.run, pr = G.profile, ph = run?.phase;
  if (A.tab === 'fight' && run) {
    if (ph === 'boon') return showHint('boons');
    if (ph === 'doors' && run.doors?.length > 1) return showHint('choice');
    if (ph === 'event') return showHint('event');
    if (ph === 'merchant') return showHint('merchant');
    if ((ph === 'clear' || ph === 'doors') && M(pr).belt.some(Boolean)) return showHint('belt');
    return;
  }
  if (A.tab === 'shop') return showHint('shop');
  if (A.tab === 'map') { if (M(pr).abyss.unlocked) showHint('abyss'); if ((pr.best?.biome || 1) >= 3) showHint('rifts'); if ((pr.best?.biome || 1) >= 2) showHint('bounty'); return showHint('map'); }
  if (A.tab === 'forge' && forge.sub === 'workshop') return showHint('workshop');
  if (A.tab === 'forge' && (forge.mode === 'merge' || pr.items.some(i => i.r >= 3)) && (pr.best?.biome || 1) < 4 && pr.meta.tabsSeen?.forge) return showHint('anvil');
  if (A.tab === 'gear' && pr.items.some(i => i.set)) return showHint('sets');
}

// a tiny card (icon, title, one line), tap anywhere to close
registerModal('hint', {
  draw() {
    const { W, L } = A, d = HINTS[A.hintId];
    if (!d) { A.modal = null; return; }
    const k = Math.min(1, (A.t - (A.modalT || 0)) / 0.18), e = 1 - (1 - k) ** 3;
    alpha(0.35 * e, () => rect(0, 0, W, A.H, INK));
    const close = () => { A.modal = null; A.sfx('ui'); };
    region(0, 0, W, A.H, { onTap: close });
    const w = W - 12, x = 6, lines = wrap(d.text, w - 28).slice(0, 2), h = 21 + lines.length * 9;
    const y = Math.round(L.FIELD + (L.PANEL - L.FIELD - h) / 2 + (1 - e) * 12);
    panel(x, y, w, h, { fill: UI.panel, top: R.G[2] });
    icon(d.icon, x + 11, y + 20, {});
    text(fitText(d.title, w - 30), x + 22, y + 6, R.G[3], { outline: false });
    lines.forEach((l, i) => text(l, x + 22, y + 16 + i * 9, WHITE, { outline: false }));
  },
});

// demo scenes for screenshots: ?demo=hint-<id>
A.demos ||= {};
for (const id of Object.keys(HINTS)) A.demos['hint-' + id] = () => { A.hintId = id; A.modal = 'hint'; };
