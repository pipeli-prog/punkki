// Meta view glue: icons, SFX, skill visuals for the new skills, status float texts, shockwaves, currency info.
import './art.js';
import { RAMPS, INK, WHITE, UI } from '../../gfx/palette.js';
import { registerSfx, tone, noise, arp } from '../../audio.js';
import { onFx, FX, spark, ring, shake, flash, floatText, banner } from '../fx.js';
import { A, rect, text, region, alpha, panel, button, textBox, fitText, icon } from '../kit.js';
import { registerModal } from '../screens/registry.js';
import { fmt } from '../../data/balance.js';
import { amount } from '../../meta/state.js';

const R = RAMPS;
const rnd = (a, b) => a + Math.random() * (b - a);

registerSfx('anvil', () => { noise(0.08, 0.35, 2500); tone(1400, 1300, 0.12, 'square', 0.12); tone(2100, 2000, 0.18, 'triangle', 0.08, 0.02); });
registerSfx('forge', () => { noise(0.15, 0.3, 800); arp([392, 523, 784, 1047], 0.05, 'square', 0.12, 0.15); });
registerSfx('sacrifice', () => { noise(0.5, 0.3, 300); tone(220, 55, 0.6, 'sawtooth', 0.2); arp([330, 262, 196], 0.12, 'triangle', 0.15, 0.2); });
registerSfx('coins', () => { for (let i = 0; i < 5; i++) tone(1320 + i * 90, 1760, 0.05, 'square', 0.05, i * 0.04); });
registerSfx('claim', () => { arp([784, 988, 1319, 1568, 2093], 0.05, 'triangle', 0.16, 0.18); });

// ---- the 12 new skills' visuals (mend…freeze are drawn by fx.js) ----
onFx('skill', (ev, view) => {
  const G = A.game, L = A.L;
  const foes = G.enemies.filter(e => !e.dead && !e.object).map(e => view.pos[e.uid]).filter(Boolean);
  const at = uid => view.pos[uid];
  switch (ev.id) {
    case 'poison': for (const p of foes) spark(p.x, p.mid, [R.T[3], R.T[2], R.M[3]], 16, 30, { up: 20, g: -10 }); flash(R.T[2], 0.25); A.sfx('ignite'); break;
    case 'drain': for (const p of foes) { FX.arcs.push({ x0: p.x, y0: p.mid, x1: A.W / 2, y1: L.HPROW, life: 0.35, c: R.R[3], thick: true }); spark(p.x, p.mid, [R.R[3], R.R[2]], 10, 40); } A.sfx('heal'); break;
    case 'vampire': flash(R.R[1], 0.4); for (const p of foes) { spark(p.x, p.mid, [R.R[3], R.V[3], WHITE], 18, 60); FX.arcs.push({ x0: p.x, y0: p.mid, x1: A.W / 2, y1: L.HPROW, life: 0.4, c: R.V[3] }); } shake(2); A.sfx('heal'); break;
    case 'critical': banner('CRITICAL!', R.R[3], { life: 0.9, y: L.FIELD + 26, scale: 2 }); flash(R.R[2], 0.25); A.sfx('crit'); break;
    case 'meteor': { const p = at(G.p.meteorUid) || foes[0]; if (p) { for (let i = 0; i < 3; i++) FX.rings.push({ x: p.x, y: p.mid, r: 2 + i * 4, life: 0.5, max: 0.5, c: i ? R.O[2] : WHITE }); spark(p.x, p.mid, [R.O[3], R.O[2], R.G[3], WHITE], 40, 130); } shake(4); flash(R.O[3], 0.45); A.sfx('smash'); break; }
    case 'execute': { const p = at(G.p.meteorUid) || at(ev.uid); if (p) { FX.arcs.push({ x0: p.x - 14, y0: p.top - 10, x1: p.x + 14, y1: p.mid + 8, life: 0.25, c: WHITE, thick: true }); spark(p.x, p.mid, [WHITE, R.R[3]], 20, 90); } shake(3); A.sfx('crit'); break; }
    case 'gamble': for (const p of foes) floatText(p.x, p.top - 6, ['?', '!', '$'][Math.floor(Math.random() * 3)], R.G[3], { scale: 2, life: 0.6 }); flash(R.G[2], 0.25); A.sfx('chest'); break;
    case 'midas': flash(R.G[3], 0.4); banner('MIDAS TOUCH', R.G[3], { life: 1, y: L.FIELD + 26, scale: 1 }); for (let i = 0; i < 30; i++) FX.parts.push({ x: rnd(10, A.W - 10), y: L.FIELD + rnd(0, 20), vx: rnd(-10, 10), vy: rnd(20, 60), g: 60, life: rnd(0.6, 1.2), max: 0, c: R.G[3], s: 1 }); A.sfx('coins'); break;
    case 'haste': banner('HASTE', R.B[3], { life: 0.8, y: L.FIELD + 26, scale: 1 }); spark(A.W / 2, L.PANEL - 8, [R.B[3], WHITE], 18, 80); A.sfx('dodge'); break;
    case 'whirl': for (let i = 0; i < 3; i++) FX.rings.push({ x: A.W / 2, y: L.FLOOR + 30, r: 6 + i * 8, life: 0.5, max: 0.5, c: R.S[3] }); banner('WHIRL', WHITE, { life: 0.8, y: L.FIELD + 26, scale: 1 }); A.sfx('whoosh'); break;
    case 'refresh': flash(R.B[2], 0.35); banner('REFRESH!', R.B[3], { life: 0.9, y: L.FIELD + 26, scale: 1 }); A.sfx('level'); break;
    case 'aura': FX.rings.push({ x: A.W / 2, y: L.HPROW, r: 6, life: 0.6, max: 0.6, c: R.G[3] }); banner('AURA', R.G[3], { life: 0.8, y: L.FIELD + 26, scale: 1 }); A.sfx('heal'); break;
  }
});
// mod procs and workshop shockwaves
onFx('status', (ev, view) => {
  const p = view.pos[ev.uid];
  if (!p) return;
  const col = { BLIND: R.S[3], MISS: WHITE, DEFLECT: R.B[3], BOOM: R.O[3] }[ev.text] || WHITE;
  floatText(p.x, p.top - 8, ev.text, col, { life: 0.7 });
  if (ev.boom) { FX.rings.push({ x: p.x, y: p.mid, r: 3, life: 0.35, max: 0.35, c: R.O[3] }); spark(p.x, p.mid, [R.O[3], R.G[3]], 16, 80); A.sfx('crack'); }
});
onFx('shockwave', ev => {
  const L = A.L;
  for (let i = 0; i < 3; i++) FX.rings.push({ x: A.W / 2, y: L.PANEL - 6, r: 4 + i * 6, life: 0.45, max: 0.45, c: ev.kind === 'parry' ? R.G[3] : R.B[3] });
  shake(3);
  banner(ev.kind === 'parry' ? 'KINETIC PARRY' : 'OVERLOAD!', ev.kind === 'parry' ? R.G[3] : R.B[3], { life: 0.7, y: L.FIELD + 30, scale: 1 });
  A.sfx('break');
});

// ---- currency info popup (tap a currency chip) ----
export const CUR_INFO = {
  gold: ['GOLD', 'coin', 'KILLS, CHESTS, TREASURE ROOMS, GOLDEN GOBLINS, EVENTS.', 'FORGE UPGRADE + EMPOWER, WORKSHOP, SHOP CHESTS, SACRIFICE, MERCHANT.'],
  gems: ['GEMS', 'gem', 'BOSSES, ACHIEVEMENTS, JACKPOTS, LOCKPICK BOXES, RIFTS, GEM PROSPECTOR.', 'SOCKET + REFORGE MODS, MYTHIC + SET CHESTS, BOON REROLLS, MERCHANT SPECIALS.'],
  shards: ['SHARDS', 'shard', 'SALVAGING ITEMS, BOSSES, MINI-BOSSES, SHINY LEGENDS, LOCKPICK BOXES.', 'EMPOWER, ASCEND, WORKSHOP UPGRADES.'],
  sing: ['SINGULARITY CORE', 'sing', 'ABYSS AND MYTHIC RIFT BOSSES.', 'ASCEND A MYTHICAL ITEM TO SINGULARITY.'],
  core: ['UNSTABLE CORE', 'core', 'BOSSES (BIOME 2+), 4X4 LOCKPICK BOXES, MERCHANT.', 'OPENS A CONDUIT CHEST (TIMING MINIGAME).'],
  lockpick: ['LOCKPICK', 'lockpick', 'TREASURE ROOMS, MERCHANT, EVENTS.', 'OPENS A LOCKPICK BOX (MEMORY MINIGAME).'],
  keychest: ['KEY CHEST', 'keychest', 'EVERY LEVEL-UP, ACHIEVEMENT SERIES.', 'GIVES CHEST KEYS OR GAMBLE CHESTS.'],
  'key:wood': ['CHEST KEYS', 'key_gold', 'KEY CHESTS, BOSSES, ACHIEVEMENTS.', 'A KEY OPENS ITS CHEST TIER FOR FREE. USED AUTOMATICALLY FIRST.'],
};
function drawCurInfo() {
  const { W, L } = A;
  const info = CUR_INFO[A.curInfo] || CUR_INFO.gold;
  const k = Math.min(1, (A.t - (A.modalT || 0)) / 0.15);
  alpha(0.7 * k, () => rect(0, 0, W, A.H, INK));
  region(0, 0, W, A.H, { onTap: () => { A.modal = null; A.sfx('ui'); } });
  const x = 10, w = W - 20, h = 112, y = Math.round(L.FIELD + 40 + (1 - k) * 16);
  panel(x, y, w, h, { fill: UI.panel, top: R.G[3] });
  icon(info[1], x + 12, y + 14, {});
  text(info[0], x + 24, y + 5, R.G[3], { outline: false });
  text(`YOU HAVE ${fmt(amount(A.game.profile, A.curInfo === 'key:wood' ? 'key:wood' : A.curInfo))}`, x + w - 6, y + 5, WHITE, { align: 'right', outline: false });
  if (A.curInfo === 'key:wood') { const kr = A.game.profile.keyring; text(`WOOD ${kr.wood}  IRON ${kr.iron}  GOLD ${kr.gold}  MYTHIC ${kr.mythic}`, x + w / 2, y + 14, WHITE, { align: 'center', outline: false }); }
  text('HOW TO GET', x + 6, y + 24, R.M[3], { outline: false });
  textBox(info[2], x + 6, y + 33, w - 12, 26, WHITE);
  text('WHAT FOR', x + 6, y + 62, R.B[3], { outline: false });
  textBox(info[3], x + 6, y + 71, w - 12, 26, WHITE);
}
registerModal('curinfo', { draw: drawCurInfo });
import './demo.js';
