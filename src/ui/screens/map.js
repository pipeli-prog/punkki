// Map tab (DESIGN §1, §13, §18): DESCENT (pick an unlocked start biome, the Abyss), RIFTS (keys, entry card,
// heat cards, hold to enter) and BOUNTY (the bounty board + Shiny Hunter). Owner: modes pack (agent D).
import { RAMPS, INK, WHITE, UI, RARITY } from '../../gfx/palette.js';
import { compile, drawSprite } from '../../gfx/sprite.js';
import { ENEMY, ICON } from '../../art/sprites.js';
import { BIOMES } from '../../data/biomes.js';
import { ENEMIES } from '../../data/enemies.js';
import { fmt } from '../../data/balance.js';
import { makeBackground } from '../../gfx/bg.js';
import { A, rect, text, textWidth, icon, region, alpha, panel, button, fitText, textBox, clamp, ease } from '../kit.js';
import { registerScreen } from './registry.js';
import { M, ws, bestD, canSpend } from '../../content/modes/common.js';
import { RIFT_TIERS, RIFT_IDS, HEATS, HEAT_IDS, heatSlots, riftUnlocked, rewardMult, abyssUnlocked, timeAttackLimit } from '../../content/modes/rifts.js';
import { BOUNTY, BOUNTY_IDS, cardDone, roomsLeft, claimCard, rerollSlot, rerollCost, refreshBounty } from '../../content/modes/bounty.js';
import { shinyNeed } from '../../content/modes/variants.js';

const R = RAMPS;
const ui = { sub: 'descent', tier: null, heat: [], heatInfo: null, hold: 0, bsel: null, thumbs: new Map() };
const runActive = G => G.run && !['dead', 'victory', 'riftdone'].includes(G.run.phase);

function subTabs(y) {
  const { W } = A, tabs = [['descent', 'DESCENT'], ['rifts', 'RIFTS'], ['bounty', 'BOUNTY']], w = Math.floor((W - 12) / 3);
  tabs.forEach(([id, label], i) => {
    const x = 6 + i * w, on = ui.sub === id;
    rect(x, y, w - 2, 12, INK); rect(x + 1, y + 1, w - 4, 10, on ? UI.panelHi : UI.panel);
    if (on) rect(x + 1, y + 1, w - 4, 1, R.G[2]);
    text(label, x + w / 2 - 1, y + 3, on ? WHITE : R.S[3], { align: 'center', outline: false });
    region(x, y, w - 2, 12, { onTap: () => { ui.sub = id; A.sfx('ui'); }, button: true });
  });
}

function drawMap(bg) {
  const { W, L } = A, G = A.game;
  A.ctx.drawImage(bg, 0, 0);
  alpha(0.85, () => rect(0, 0, W, L.TABS, INK));
  subTabs(L.FIELD + 2);
  const box = { x: 6, y: L.FIELD + 18, w: W - 12, h: L.TABS - L.FIELD - 22 };
  if (ui.sub === 'descent') drawDescent(G, box);
  else if (ui.sub === 'rifts') drawRifts(G, box);
  else drawBounty(G, box);
}

// ---------------------------------------------------------------- DESCENT
function thumb(b) {
  if (ui.thumbs.has(b)) return ui.thumbs.get(b);
  const { W, L } = A;
  let c = null;
  try { c = b === 'abyss' ? makeBackground(8, W, L, 99, { doors: 1, depth: 30, bg: 'abyss' }) : makeBackground(b, W, L, 77 + b * 5, { doors: 1 }); } catch { c = null; }
  ui.thumbs.set(b, c);
  return c;
}
function drawDescent(G, { x, y, w, h }) {
  const pr = G.profile, best = pr.best.biome || 1;
  const ids = Object.keys(BIOMES).map(Number).filter(n => n >= 1 && n <= 8).sort((a, b) => a - b);
  const sel = pr.startBiome && pr.startBiome <= best ? pr.startBiome : best;
  const ch = 24, gap = 3;
  const card = (i, b, open, name, sub, isSel, onTap, art) => {
    const cy = y + i * (ch + gap);
    const pressed = A.pressed && A.pressed.x === x && A.pressed.y === cy;
    panel(x, cy, w, ch, { fill: open ? (pressed ? UI.panelEdge : UI.panelHi) : UI.panel, top: isSel ? R.G[3] : open ? R.M[2] : null });
    const tw = 58, tx = x + w - tw - 1;
    if (art) { const c = thumb(art); if (c) { const { L } = A; A.ctx.drawImage(c, Math.round(A.W / 2 - tw), L.FLOOR - 44, tw * 2, 44, tx, cy + 1, tw, 22); } }
    if (!open) alpha(0.8, () => rect(tx, cy + 1, tw, 22, INK));
    text(String(b), x + 8, cy + 8, open ? R.G[3] : R.S[2], { align: 'center' });
    text(fitText(open ? name : '???', w - tw - 20), x + 16, cy + 4, open ? WHITE : R.S[2], { outline: false });
    text(fitText(sub, w - tw - 20), x + 16, cy + 14, isSel ? R.G[3] : R.S[3], { outline: false });
    if (!open) icon('lock', tx + tw / 2, cy + 17, { outline: false });
    if (isSel) { rect(x + 1, cy + 1, 2, ch - 2, R.G[3]); alpha(0.5 + 0.5 * Math.sin(A.t * 4), () => rect(tx, cy + 1, tw, 1, R.G[3])); }
    if (open && onTap) region(x, cy, w, ch, { onTap, button: true });
  };
  ids.forEach((b, i) => {
    const open = b <= best || A.mapPreview;
    const isSel = open && b === sel;
    card(i, b, open, (BIOMES[b].name || '').toUpperCase(), open ? (b < best ? 'CLEARED' : '') : '', isSel, () => { pr.startBiome = b; A.sfx('ui'); G.emit('save', {}); }, b);
  });
  // the Abyss
  const ai = ids.length, ab = M(pr).abyss, aOpen = abyssUnlocked(pr);
  card(ai, 'A', aOpen, 'THE ABYSS', aOpen ? `BEST ${ab.best}` : '', false, null, 'abyss');
  const by = y + (ai + 1) * (ch + gap) + 2, bh = Math.min(20, y + h - by);
  if (runActive(G)) { button(x, by, w, bh, 'BACK TO RUN', () => A.setTab('fight'), { variant: 'gold' }); return; }
  if (aOpen) {
    const bw = Math.floor((w - 4) / 2);
    button(x, by, bw, bh, `DESCEND ${sel}-1`, () => go(G, { biome: sel }), { variant: 'gold' });
    button(x + bw + 4, by, bw, bh, ab.checkpoint ? `ABYSS ${ab.checkpoint + 1}` : 'ABYSS', () => go(G, { mode: 'abyss', biome: 8 }), { variant: 'red' });
  } else button(x, by, w, bh, `DESCEND ${sel}-1`, () => go(G, { biome: sel }), { variant: 'gold' });
}
function go(G, opts) { G.startRun(null, { descend: true, ...opts }); if (G.run) A.setTab('fight'); }

// ---------------------------------------------------------------- RIFTS
const SHORT = { shielded: 'SHIELD', vampiric: 'VAMPIRE', fragile: 'FRAGILE', regen: 'REGEN', phase: 'PHASE', berserker: 'BERSERK', shuffle: 'SHUFFLE', sluggish: 'SLUGGISH', timeattack: 'TIMED', antimagic: 'NOMAGIC', rust: 'RUST', crowded: 'CROWDED' };
function drawRifts(G, { x, y, w, h }) {
  const pr = G.profile, keys = M(pr).riftKeys;
  if (!riftUnlocked(pr)) {
    drawSprite(A.ctx, ICON.riftkey, A.W / 2, y + 60, { outline: true });
    text('RIFTS', A.W / 2, y + 70, R.V[3], { align: 'center', scale: 2 });
    icon('lock', A.W / 2, y + 102, { outline: false });
    return;
  }
  ui.tier ||= RIFT_IDS.find(t => keys[t] > 0) || 'rare';
  // keys
  const kw = Math.floor((w - 9) / 4);
  RIFT_IDS.forEach((t, i) => {
    const T = RIFT_TIERS[t], kx = x + i * (kw + 3), on = ui.tier === t, n = keys[t] || 0;
    panel(kx, y, kw, 28, { fill: on ? UI.panelEdge : UI.panelHi, top: R[T.col][on ? 3 : 1] });
    alpha(n ? 1 : 0.35, () => drawSprite(A.ctx, ICON.riftkey, kx + 11, y + 14, { outline: false }));
    text(`x${n}`, kx + kw - 4, y + 6, n ? WHITE : R.S[2], { align: 'right', outline: false });
    text(t === 'legendary' ? 'LEGEND' : t.toUpperCase(), kx + kw / 2, y + 18, R[T.col][3], { align: 'center', outline: false });
    region(kx, y, kw, 28, { onTap: () => { ui.tier = t; A.sfx('ui'); }, button: true });
  });
  // entry card
  const T = RIFT_TIERS[ui.tier], cy = y + 32, slots = heatSlots(pr);
  ui.heat = ui.heat.filter(id => HEATS[id]).slice(0, slots);
  panel(x, cy, w, 58, { fill: UI.panel, top: R[T.col][2] });
  text(T.name.toUpperCase(), x + 5, cy + 4, R[T.col][3], { outline: false });
  text(`DIFF ${bestD(pr) + T.dPlus}`, x + w - 5, cy + 4, R.S[3], { align: 'right', outline: false });
  // layout pips: M mob, E encounter, B boss, S legend
  const lc = { M: R.M[3], E: R.O[3], B: R.R[2], S: R.G[3] };
  const lw = Math.min(11, Math.floor((w - 10) / T.layout.length));
  [...T.layout].forEach((ch, i) => { const px = x + 5 + i * lw; rect(px, cy + 14, lw - 2, 9, INK); rect(px + 1, cy + 15, lw - 4, 7, lc[ch]); if (ch === 'B') rect(px + Math.floor(lw / 2) - 2, cy + 17, 2, 2, INK); });
  const cnt = c => [...T.layout].filter(x => x === c).length, parts = [['M', 'MOB'], ['E', 'WAVE'], ['B', 'BOSS'], ['S', 'LEGEND']].filter(([c]) => cnt(c)).map(([c, n]) => `${cnt(c)} ${n}${cnt(c) > 1 ? 'S' : ''}`);
  text(fitText(parts.join('  '), w - 10), x + 5, cy + 26, R.S[3], { outline: false });
  const mult = rewardMult(ui.heat, pr);
  text(fitText(`LOOT x${mult.toFixed(1)} ${T.idx >= 4 ? '+SING. CORE' : T.idx >= 3 ? '+CORE +CHARM' : T.idx >= 2 ? '+CHARM +CANDY' : '+CANDY'}`, w - 10), x + 5, cy + 36, R.G[3], { outline: false });
  if (ws(pr, 'cartographer')) text(fitText('25% KEY KEPT', w - 10), x + 5, cy + 46, R.B[3], { outline: false });
  // heat cards
  const hy = cy + 62, hw = Math.floor((w - 6) / 3), hh = 21;
  text(fitText(`HEAT ${ui.heat.length}/${slots}  +30% EACH`, w), x, hy, R.R[3], { outline: false });
  HEAT_IDS.forEach((id, i) => {
    const hx = x + (i % 3) * (hw + 3), yy = hy + 10 + Math.floor(i / 3) * (hh + 3), on = ui.heat.includes(id);
    panel(hx, yy, hw, hh, { fill: on ? R.R[0] : UI.panelHi, top: on ? R.R[3] : UI.panelEdge });
    drawSprite(A.ctx, ICON[HEATS[id].icon] || ICON.flame, hx + hw / 2, yy + 10, { outline: false });
    text(fitText(SHORT[id], hw - 4), hx + hw / 2, yy + 12, on ? WHITE : R.S[3], { align: 'center', outline: false });
    if (on) rect(hx + hw - 5, yy + 3, 3, 3, R.R[3]);
    region(hx, yy, hw, hh, { onTap: () => {
      ui.heatInfo = id;
      if (on) ui.heat = ui.heat.filter(h => h !== id);
      else if (ui.heat.length < slots) ui.heat.push(id); else { A.sfx('deny'); return; }
      A.sfx(on ? 'ui' : 'flip');
    }, button: true });
  });
  const iy = hy + 10 + 4 * (hh + 3);
  const info = ui.heatInfo ? HEATS[ui.heatInfo] : null;
  let line = info ? `${info.name.toUpperCase()}: ${info.desc.toUpperCase()}` : '';
  if (ui.heatInfo === 'timeattack') line = `TIME ATTACK: ${Math.round(timeAttackLimit([...T.layout].map(c => ({ type: c === 'B' ? 'boss' : 'fight' }))))} S OF FIGHTING`;
  textBox(line, x, iy, w, 16, info ? R.S[3] : R.S[2], { align: 'center', maxLines: 2 });
  // hold to enter
  const by = y + h - 22, n = keys[ui.tier] || 0;
  if (runActive(G)) { button(x, by, w, 20, 'IN A RUN', () => A.setTab('fight'), { variant: 'dim' }); return; }
  if (!n) { button(x, by, w, 20, 'NO KEY', () => {}, { disabled: true }); return; }
  const pressed = A.pressed && A.pressed.x === x && A.pressed.y === by;
  if (pressed) { ui.hold = Math.min(1, ui.hold + 1 / 60 / 0.8); if (ui.hold >= 1) { ui.hold = 0; enterRift(G); return; } } else ui.hold = Math.max(0, ui.hold - 0.08);
  panel(x, by, w, 20, { fill: R.V[1], top: R.V[3] });
  rect(x + 1, by + 1, Math.round((w - 2) * ui.hold), 18, R.V[2]);
  text(ui.hold > 0 ? 'HOLD...' : 'HOLD TO ENTER', x + w / 2, by + 7, WHITE, { align: 'center', outline: false });
  region(x, by, w, 20, { onDown: () => A.sfx('charge'), button: true });
}
function enterRift(G) {
  G.startRun(null, { mode: 'rift', biome: 1, ext: { tier: ui.tier, heat: [...ui.heat] } });
  if (G.run) { A.setTab('fight'); A.sfx('boss'); }
}

// ---------------------------------------------------------------- BOUNTY
const thumbCache = new Map();
function portrait(id) {
  if (thumbCache.has(id)) return thumbCache.get(id);
  const rows = ENEMY[ENEMIES[id]?.sprite] || ENEMY[id];
  const c = rows ? compile(rows) : null;
  thumbCache.set(id, c);
  return c;
}
function drawBounty(G, { x, y, w, h }) {
  const pr = G.profile, b = M(pr).bounty;
  refreshBounty(G);
  const sw = Math.floor((w - 8) / 5), sh = 22, chh = 14 + 2 * (sh + 2);
  let cy = y;
  for (const tier of BOUNTY_IDS) {
    const T = BOUNTY[tier], c = b.cards[tier], col = [R.W[2], R.B[3], R.G[3]][T.idx];
    panel(x, cy, w, chh, { fill: UI.panel, top: col });
    text(T.name, x + 4, cy + 4, col, { outline: false });
    if (!T.unlock(pr)) { text(fitText('LOCKED: ' + T.unlockText, w - 8), x + w / 2, cy + 26, R.S[2], { align: 'center', outline: false }); cy += chh + 4; continue; }
    if (!c) { const n = roomsLeft(pr, tier), nw = textWidth(String(n)) + 11; icon('clock', Math.round(x + w / 2 - nw / 2) + 4, cy + 34, { outline: false }); text(String(n), Math.round(x + w / 2 - nw / 2) + 11, cy + 26, R.S[3], { outline: false }); cy += chh + 4; continue; }
    const done = c.slots.filter(s => s.done).length;
    text(`${done}/${c.slots.length}`, x + w - 4, cy + 4, done === c.slots.length ? R.G[3] : WHITE, { align: 'right', outline: false });
    c.slots.forEach((s, i) => {
      const sx = x + 3 + (i % 5) * (sw + 0.5), sy = cy + 12 + Math.floor(i / 5) * (sh + 2), selected = ui.bsel && ui.bsel.tier === tier && ui.bsel.i === i;
      rect(sx, sy, sw - 1, sh, INK);
      rect(sx + 1, sy + 1, sw - 3, sh - 2, selected ? UI.panelEdge : s.boss ? R.R[0] : UI.panelHi);
      if (s.boss) rect(sx + 1, sy + 1, sw - 3, 1, R.G[2]);
      const p = portrait(s.id);
      if (p) {
        const k = p.width > sw - 4 || p.height > sh - 3 ? Math.min((sw - 4) / p.width, (sh - 3) / p.height) : 1, dw = Math.max(1, Math.round(p.width * k)), dh = Math.max(1, Math.round(p.height * k));
        alpha(s.done ? 0.35 : 1, () => A.ctx.drawImage(p, Math.round(sx + sw / 2 - dw / 2), sy + sh - 1 - dh, dw, dh));
      }
      if (s.done) { // red ink stamp
        const cx = Math.round(sx + sw / 2), cyy = sy + sh / 2;
        for (let a = 0; a < 20; a++) { const t = a / 20 * Math.PI * 2; rect(Math.round(cx + Math.cos(t) * 7), Math.round(cyy + Math.sin(t) * 7), 1, 1, R.R[2]); }
        [[-4, 0], [-3, 1], [-2, 2], [-1, 1], [0, 0], [1, -1], [2, -2], [3, -3]].forEach(([dx, dy]) => rect(cx + dx, Math.round(cyy) + dy, 2, 2, R.R[3]));
      }
      const ii = i;
      region(sx, sy, sw - 1, sh, { onTap: () => { ui.bsel = { tier, i: ii }; A.sfx('ui'); }, button: true });
    });
    if (cardDone(c)) {
      const k = 0.5 + 0.5 * Math.sin(A.t * 5);
      alpha(0.6, () => rect(x + 1, cy + 11, w - 2, chh - 12, INK));
      button(x + 20, cy + 22, w - 40, 18, 'CLAIM', () => { const lines = claimCard(G, tier); if (lines) { A.sfx('victory'); A.showRewards?.(T.name + ' CLAIMED', lines, col); } }, { variant: 'gold' });
      alpha(k * 0.4, () => rect(x + 20, cy + 22, w - 40, 1, WHITE));
    }
    cy += chh + 4;
  }
  // selected slot: who, where, reroll
  const s = ui.bsel && b.cards[ui.bsel.tier]?.slots[ui.bsel.i];
  if (s) {
    const def = ENEMIES[s.id], home = Object.entries(BIOMES).find(([, B]) => B.pool?.some(p => p[0] === s.id) || B.boss === s.id || B.mini === s.id);
    text(fitText(`${(def?.name || s.id).toUpperCase()}${home ? ' · BIOME ' + home[0] : ''}${s.boss ? ' · BOSS' : ''}`, w), x, cy, s.done ? R.M[3] : WHITE, { outline: false });
    const cost = rerollCost(pr, ui.bsel.tier, s);
    if (!s.done) button(x, cy + 9, w, 16, cost.gems ? `REROLL ${cost.gems}` : `REROLL ${fmt(cost.gold)}`, () => { if (rerollSlot(G, ui.bsel.tier, ui.bsel.i)) A.sfx('flip'); else A.sfx('deny'); }, { variant: 'blue', disabled: !canSpend(pr, cost), iconName: cost.gems ? 'gem' : 'coin' });
    cy += 28;
  } else cy += 4;
  // Shiny Hunter
  const sh2 = ws(pr, 'shiny');
  if (cy + 16 <= y + h) {
    if (sh2) {
      const need = shinyNeed(pr), have = Math.min(need, pr.meta?.shinyKills || 0), on = M(pr).shiny.on;
      drawSprite(A.ctx, ICON.star, x + 5, cy + 12, { outline: false });
      text(fitText(`SHINY ${have}/${need}`, w - 50), x + 12, cy, on ? R.G[3] : R.S[3], { outline: false });
      rect(x + 12, cy + 9, w - 52, 4, INK); rect(x + 13, cy + 10, Math.round((w - 54) * have / need), 2, on ? R.G[3] : R.S[2]);
      button(x + w - 36, cy, 36, 13, on ? 'ON' : 'OFF', () => { M(pr).shiny.on = !on; G.emit('save', {}); }, { variant: on ? 'gold' : 'dim' });
    }
  }
}

registerScreen('map', { label: 'MAP', icon: 'scroll', order: 60, draw: drawMap });
export const mapUI = ui;
void ease; void clamp; void RARITY;
