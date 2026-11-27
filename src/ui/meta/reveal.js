// Full-screen reveals for meta rewards: chest roulette → item card with rays → fan of cards; forge strikes
// (old → new numbers), mod roulette (Socket/Reforge), Key Chest roulette, workshop confetti.
// reveal(kind, data) opens the 'reveal' modal. Tap skips the spin, then claims, then closes.
import { RAMPS, INK, WHITE, UI } from '../../gfx/palette.js';
import { drawSprite } from '../../gfx/sprite.js';
import { ICON } from '../../art/sprites.js';
import { fmt } from '../../data/balance.js';
import { RARITIES, MODS, TIERS } from '../../data/items.js';
import { A, rect, text, region, alpha, panel, fitText, textBox, wrap, clamp, ease } from '../kit.js';
import { registerModal } from '../screens/registry.js';
import { itemIcon, itemTile } from '../icons.js';
import { itemLines, itemKind, itemName, TIER_COL, mainStat, modShort } from './itemtext.js';
import { rc } from './ui.js';
import { WEAPON_SKINS } from '../../meta/data.js';

const R = RAMPS;
export const RV = { kind: null };
let parts = [];
const rnd = (a, b) => a + Math.random() * (b - a);

export function reveal(kind, data = {}) {
  Object.assign(RV, { kind, t0: A.t, phase: 'spin', data, ticks: 0, claimedT: 0 });
  parts = [];
  if (kind === 'chest') {
    const d = data;
    RV.phase = d.best ? 'spin' : 'card';
    if (d.best) RV.strip = fakeStrip(d.best, d.odds);
    RV.spin = d.fast ? 1.2 : 2.3;
  } else if (kind === 'mod') { RV.spin = 1.9; }
  else if (kind === 'keychest') { RV.spin = 1.8; }
  else { RV.phase = 'card'; burst(A.W / 2, A.H * 0.4, data.col || R.G[3], 40); }
  A.modal = 'reveal';
}
export const revealOpen = () => A.modal === 'reveal';

// ---------- particles (own system: modal draws above the field FX) ----------
function burst(x, y, col, n = 24, speed = 90, conf = false) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = rnd(0.3, 1) * speed;
    parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - (conf ? 60 : 20), g: conf ? 90 : 60, life: rnd(0.6, 1.3), t: 0, c: Array.isArray(col) ? col[i % col.length] : col, s: conf ? 2 : 1 });
  }
}
function drawParts(dt) {
  const ctx = A.ctx;
  for (const p of parts) {
    p.t += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.985;
    ctx.globalAlpha = clamp(1 - p.t / p.life, 0, 1);
    ctx.fillStyle = p.c; ctx.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s);
  }
  ctx.globalAlpha = 1;
  parts = parts.filter(p => p.t < p.life);
}
function rays(x, y, col, len = 80, n = 12, k = 1) {
  const ctx = A.ctx;
  ctx.fillStyle = col;
  for (let i = 0; i < n; i++) {
    const a = A.t * 0.6 + i * Math.PI * 2 / n;
    ctx.globalAlpha = 0.22 * k;
    for (let d = 6; d < len; d += 1) { const s = Math.round(d * 0.1); ctx.fillRect(Math.round(x + Math.cos(a) * d) - s, Math.round(y + Math.sin(a) * d), 1 + s * 2, 1); }
  }
  ctx.globalAlpha = 1;
}
function bigIcon(name, cx, bottom, k = 3, outline = true) {
  const rows = ICON[name];
  if (!rows) return;
  const key = name + k;
  const cached = (bigIcon.cache ||= {})[key];
  if (cached) { A.ctx.drawImage(cached, Math.round(cx - cached.width / 2), Math.round(bottom - cached.height)); return; }
  const w = Math.max(...rows.map(r => r.length)) + 2, h = rows.length + 2;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  drawSprite(c.getContext('2d'), rows, w / 2, h - 1, { outline });
  const b = document.createElement('canvas'); b.width = w * k; b.height = h * k;
  const g = b.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(c, 0, 0, w * k, h * k);
  bigIcon.cache[key] = b;
  A.ctx.drawImage(b, Math.round(cx - b.width / 2), Math.round(bottom - b.height));
}
const itemCanvas = new Map();
function bigItem(it, cx, bottom, k = 3) {
  const key = `${it.slot}|${it.type}|${it.set}|${it.r}`;
  let c = itemCanvas.get(key);
  if (!c) { c = document.createElement('canvas'); c.width = 24; c.height = 24; itemIcon(c.getContext('2d'), it, 12, 21); if (itemCanvas.size > 60) itemCanvas.clear(); itemCanvas.set(key, c); }
  const ctx = A.ctx; ctx.imageSmoothingEnabled = false;
  ctx.drawImage(c, Math.round(cx - 12 * k), Math.round(bottom - 24 * k + 3 * k), 24 * k, 24 * k);
}

// roulette strip: fake items with rarities by the chest odds, near-misses next to the winner
const WIN = 24;
function fakeStrip(best, odds = [40, 30, 18, 8, 3, 1]) {
  const types = Object.keys(WEAPON_SKINS), slots = ['helm', 'chest', 'gloves', 'boots'];
  const out = [];
  for (let i = 0; i < 30; i++) {
    if (i === WIN) { out.push(best); continue; }
    let u = Math.random() * odds.reduce((a, b) => a + b, 0), r = 0;
    while (r < odds.length - 1 && u > odds[r]) { u -= odds[r]; r++; }
    if (i === WIN + 1 || i === WIN - 1) r = Math.min(6, Math.max(r, best.r + (Math.random() < 0.5 ? 1 : 0)));
    const k = Math.random();
    out.push(k < 0.45 ? { slot: 'weapon', type: types[i % types.length], r, mods: [] } : k < 0.9 ? { slot: slots[i % 4], type: slots[i % 4], r, mods: [] } : { slot: 'charm', type: 'whetstone', r, mods: [] });
  }
  return out;
}

function stripPos(t, spin) { return ease.out(clamp(t / spin, 0, 1)) ** 0.9; }

// ---------- draw ----------
function draw() {
  const { W, H, L, ctx } = A;
  const dt = 1 / 60, t = A.t - RV.t0;
  const k0 = Math.min(1, t / 0.15);
  alpha(0.88 * k0, () => rect(0, 0, W, H, INK));
  region(0, 0, W, H, { onTap: tap });
  const cy = Math.round(L.FIELD + (L.TABS - L.FIELD) * 0.42);
  const d = RV.data;
  if (RV.kind === 'chest') drawChest(t, cy, d);
  else if (RV.kind === 'mod') drawMod(t, cy, d);
  else if (RV.kind === 'keychest') drawKeyChest(t, cy, d);
  else drawCard(t, cy, d);
  drawParts(dt);
}

function title(s, col, y) { text(fitText(s, A.W - 8), A.W / 2, y, col, { align: 'center' }); }
function hint(s, y) { if (Math.floor(A.t * 2) % 2) text(s, A.W / 2, y, R.S[3], { align: 'center', outline: false }); }

function drawStrip(t, cy, n, tileW, drawTile, spin) {
  const { W } = A;
  const k = stripPos(t, spin), travel = (WIN - 2.5) * tileW;
  const off = -k * travel + W / 2 - tileW / 2 - 2.5 * tileW;
  const idx = Math.floor((-off + W / 2) / tileW);
  if (idx !== RV.ticks && t < spin) { RV.ticks = idx; A.sfx('tick'); }
  A.ctx.save(); A.ctx.beginPath(); A.ctx.rect(0, cy - 16, W, 32); A.ctx.clip();
  rect(0, cy - 16, W, 32, UI.panel);
  for (let i = 0; i < n; i++) { const x = Math.round(off + i * tileW); if (x > -tileW && x < W) drawTile(i, x, cy - 13); }
  A.ctx.restore();
  // centre marker
  rect(W / 2 - 1, cy - 19, 2, 4, R.G[3]); rect(W / 2 - 3, cy - 19, 6, 1, R.G[3]);
  rect(W / 2 - 1, cy + 15, 2, 4, R.G[3]); rect(W / 2 - 3, cy + 18, 6, 1, R.G[3]);
  alpha(0.5, () => { rect(0, cy - 16, 18, 32, INK); rect(W - 18, cy - 16, 18, 32, INK); });
}

function drawChest(t, cy, d) {
  const { W, L } = A;
  if (RV.phase === 'spin') {
    title(d.title || 'OPENING...', WHITE, cy - 40);
    drawStrip(t, cy, RV.strip.length, 26, (i, x, y) => itemTile(A.ctx, RV.strip[i], x + 1, y, 24, {}), RV.spin);
    hint('TAP TO SKIP', cy + 26);
    if (t >= RV.spin + 0.15) toCard();
    return;
  }
  if (RV.phase === 'card') {
    const ct = A.t - RV.cardT;
    if (d.best) itemCard(d.best, ct, cy, d.jackpot);
    else nothingCard(ct, cy, d);
    if (d.jackpot) { const s = 1 + (Math.floor(A.t * 6) % 2); text('JACKPOT X3!', W / 2, L.FIELD + 8, Math.floor(A.t * 4) % 2 ? R.G[3] : WHITE, { align: 'center', scale: s > 1 && ct < 0.5 ? 2 : 1 }); }
    const more = (d.items?.length || 0) - (d.best ? 1 : 0);
    hint(more > 0 ? `TAP: +${more} MORE` : 'TAP TO CLAIM', L.TABS - 14);
    return;
  }
  // fan of cards: the rest of the batch
  const ft = A.t - RV.fanT, items = d.items || [];
  title(`${d.n > 1 ? d.n + ' CHESTS' : 'LOOT'}: ${items.length} ITEMS`, R.G[3], L.FIELD + 6);
  const cols = 6, s = 24, gx = Math.round((W - cols * s) / 2), top = L.FIELD + 20;
  const maxRows = Math.floor((L.TABS - 40 - top) / s);
  items.slice(0, cols * maxRows).forEach((it, i) => {
    const at = i * 0.04;
    if (ft < at) return;
    const k = Math.min(1, (ft - at) / 0.18), pop = k < 1 ? ease.back(k) : 1;
    if (k < 1 && !it._popped) { it._popped = 1; A.sfx(it.r >= 3 ? 'drop' : 'flip'); if (it.r >= 3) burst(gx + (i % cols) * s + 12, top + Math.floor(i / cols) * s + 12, rc(it.r), 10, 50); }
    const x = gx + (i % cols) * s, y = top + Math.floor(i / cols) * s;
    const ox = Math.round((W / 2 - x - 12) * (1 - pop)), oy = Math.round((L.TABS - y) * (1 - pop) * 0.5);
    itemTile(A.ctx, it, x + ox, y + oy, s - 1, { best: it === d.best });
  });
  if (items.length > cols * maxRows) text(`+${items.length - cols * maxRows} MORE IN YOUR BAG`, W / 2, L.TABS - 34, R.S[3], { align: 'center', outline: false });
  const sum = [d.gold ? `+${fmt(d.gold)} GOLD` : '', d.gems ? `+${d.gems} GEMS` : '', d.tokens ? `+${d.tokens} TOKENS` : '', d.nothing ? `${d.nothing}x NOTHING` : ''].filter(Boolean).join('  ');
  if (sum) text(fitText(sum, W - 8), W / 2, L.TABS - 25, R.G[3], { align: 'center', outline: false });
  hint('TAP TO CLOSE', L.TABS - 14);
}

function itemCard(it, ct, cy, jackpot) {
  const { W } = A;
  const col = rc(it.r), k = Math.min(1, ct / 0.25);
  rays(W / 2, cy - 8, jackpot ? R.G[3] : col, 70 + it.r * 6, 10 + it.r * 2, k);
  const s = 1 + 0.35 * (1 - ease.out(k));
  const bw = Math.round(44 * s), bx = Math.round(W / 2 - bw / 2), by = Math.round(cy - 30 - (bw - 44) / 2);
  rect(bx, by, bw, bw, INK); rect(bx + 1, by + 1, bw - 2, bw - 2, UI.panelHi);
  rect(bx + 1, by + 1, bw - 2, 2, col);
  if (it.r >= 4) alpha(0.25 + 0.15 * Math.sin(A.t * 6), () => rect(bx + 1, by + 1, bw - 2, bw - 2, col));
  bigItem(it, W / 2, by + bw - 4, 2);
  text(fitText(itemName(it).toUpperCase(), W - 8), W / 2, cy + 20, col, { align: 'center' });
  text(`LV ${it.L}`, W / 2, cy + 30, R.S[3], { align: 'center', outline: false });
  const lines = [[mainStat(it), WHITE], ...(it.mods || []).map(m => [modShort(m), TIER_COL[m.t]])].slice(0, 5);
  lines.forEach(([s2, c], i) => text(fitText(s2, W - 10), W / 2, cy + 42 + i * 9, c, { align: 'center', outline: false }));
}
function nothingCard(ct, cy, d) {
  const { W } = A;
  if (d.gold) {
    rays(W / 2, cy - 8, R.G[3], 60, 10, Math.min(1, ct * 4));
    bigIcon('coin', W / 2, cy + 6, 4);
    text(`+${fmt(d.gold)} GOLD`, W / 2, cy + 20, R.G[3], { align: 'center', scale: 1 });
    if (d.floor) text('LUCK MOD FLOOR!', W / 2, cy + 32, R.M[3], { align: 'center', outline: false });
  } else if (d.tokens) {
    rays(W / 2, cy - 8, R.V[3], 60, 10, Math.min(1, ct * 4));
    bigIcon('token', W / 2, cy + 6, 4);
    text(`+${d.tokens} SET TOKENS`, W / 2, cy + 20, R.V[3], { align: 'center' });
  } else {
    const sh = ct < 0.3 ? Math.round(Math.sin(ct * 60) * 2) : 0;
    rect(W / 2 - 20 + sh, cy - 28, 40, 40, INK); rect(W / 2 - 19 + sh, cy - 27, 38, 38, UI.panel);
    text('?', W / 2 + sh, cy - 14, R.S[2], { align: 'center', scale: 2 });
    text('NOTHING...', W / 2, cy + 20, R.S[3], { align: 'center' });
  }
}

function drawMod(t, cy, d) {
  const { W, L } = A;
  title(d.title || 'ROLLING MODIFIER...', R.B[3], cy - 40);
  const tw = 58;
  if (RV.phase === 'spin') {
    drawStrip(t, cy, d.strip.length, tw, (i, x, y) => modTile(d.strip[i], x + 1, y, tw - 2), RV.spin);
    hint('TAP TO SKIP', cy + 26);
    if (t >= RV.spin + 0.1) toCard();
    return;
  }
  const ct = A.t - RV.cardT, m = d.mod, col = TIER_COL[m.t];
  rays(W / 2, cy, col, 70, 12, Math.min(1, ct * 4));
  const s = ct < 0.2 ? 1.3 - ct * 1.5 : 1;
  modTile(m, Math.round(W / 2 - 40 * s), Math.round(cy - 13 * s), Math.round(80 * s), Math.round(26 * s));
  const lines = wrap(MODS[m.id].desc(MODS[m.id].v[m.t]).toUpperCase(), W - 20);
  lines.slice(0, 2).forEach((l, i) => text(l, W / 2, cy + 22 + i * 9, WHITE, { align: 'center', outline: false }));
  if (d.item) text(fitText('ON ' + itemName(d.item).toUpperCase(), W - 10), W / 2, cy + 44, R.S[3], { align: 'center', outline: false });
  hint('TAP TO CONTINUE', L.TABS - 14);
}
function modTile(m, x, y, w, h = 26) {
  const col = TIER_COL[m.t];
  rect(x, y, w, h, INK); rect(x + 1, y + 1, w - 2, h - 2, UI.panelHi); rect(x + 1, y + 1, w - 2, 2, col);
  const ic = MODS[m.id].icon || (MODS[m.id].kind === 'weapon' ? 'sword' : 'shield');
  drawSprite(A.ctx, ICON[ic] || ICON.star, x + 8, y + h - 6, { outline: false });
  text(fitText(MODS[m.id].name.toUpperCase(), w - 20), x + 16, y + Math.round(h / 2) - 5, WHITE, { outline: false });
  text(TIERS[m.t], x + 16, y + Math.round(h / 2) + 3, col, { outline: false });
}

const KEY_ICON = g => g.key ? 'key_' + g.key : 'ch_gamble';
const KEY_LABEL = g => g.key ? `${g.key.toUpperCase()} KEY` : `${g.gamble} GAMBLE CHESTS`;
function drawKeyChest(t, cy, d) {
  const { W, L } = A;
  title('KEY CHEST', R.G[3], cy - 40);
  if (!RV.kstrip) { RV.kstrip = Array.from({ length: 30 }, (_, i) => i === WIN ? d.roll : d.table[Math.floor(Math.random() * d.table.length)]); }
  if (RV.phase === 'spin') {
    drawStrip(t, cy, 30, 30, (i, x, y) => { const g = RV.kstrip[i].give; rect(x + 1, y, 28, 26, INK); rect(x + 2, y + 1, 26, 24, UI.panelHi); drawSprite(A.ctx, ICON[KEY_ICON(g)], x + 15, y + 18, {}); if (g.gamble) text(String(g.gamble), x + 26, y + 16, WHITE, { align: 'right', outline: true }); }, RV.spin);
    hint('TAP TO SKIP', cy + 26);
    if (t >= RV.spin + 0.1) toCard();
    return;
  }
  const ct = A.t - RV.cardT, g = d.roll.give;
  rays(W / 2, cy - 6, g.key === 'mythic' ? R.V[3] : R.G[3], 70, 12, Math.min(1, ct * 4));
  bigIcon(KEY_ICON(g), W / 2, cy + 8, 4);
  text(KEY_LABEL(g), W / 2, cy + 20, R.G[3], { align: 'center' });
  hint('TAP TO CLAIM', L.TABS - 14);
}

// generic card: forge results, workshop, unlocks. data: { title, col, item?, icon?, big?, lines: [[label, a, b]], sub, confetti }
function drawCard(t, cy, d) {
  const { W, L } = A;
  const col = d.col || R.G[3], k = Math.min(1, t / 0.25);
  if (t < 0.12) alpha(1 - t / 0.12, () => rect(0, 0, W, A.H, WHITE));
  rays(W / 2, cy - 12, col, 70, 12, k);
  if (d.confetti && t < 0.05) burst(W / 2, cy - 30, [R.G[3], R.R[3], R.B[3], R.M[3], R.V[3], WHITE], 70, 120, true);
  title(d.title, col, L.FIELD + 10);
  const bob = Math.round(Math.sin(A.t * 3) * 1.5);
  const s = 1 + 0.4 * (1 - ease.out(k));
  if (d.item) {
    const bw = Math.round(44 * s), bx = Math.round(W / 2 - bw / 2), by = Math.round(cy - 34 - (bw - 44) / 2) + bob;
    rect(bx, by, bw, bw, INK); rect(bx + 1, by + 1, bw - 2, bw - 2, UI.panelHi); rect(bx + 1, by + 1, bw - 2, 2, rc(d.item.r));
    bigItem(d.item, W / 2, by + bw - 4, 2);
    text(fitText(itemName(d.item).toUpperCase(), W - 8), W / 2, cy + 16, rc(d.item.r), { align: 'center' });
  } else if (d.icon) { bigIcon(d.icon, W / 2, cy + 4 + bob, 4); }
  if (d.big) text(d.big, W / 2, cy + 16, col, { align: 'center', scale: 2 });
  let y = cy + 30;
  for (const [label, a, b] of d.lines || []) {
    const roll = Math.min(1, Math.max(0, (t - 0.3) / 0.6));
    const shown = typeof b === 'number' && typeof a === 'number' ? a + (b - a) * ease.out(roll) : b;
    const fa = typeof a === 'number' ? fmtN(a, d.pct) : a, fb = typeof shown === 'number' ? fmtN(shown, d.pct) : shown;
    text(label, 10, y, R.S[3], { outline: false });
    text(fitText(fa != null && fa !== '' ? `${fa} > ${fb}` : String(fb), W - 70), W - 10, y, roll >= 1 ? R.M[3] : WHITE, { align: 'right', outline: false });
    y += 10;
  }
  if (d.sub) textBox(d.sub.toUpperCase(), 10, y + 4, W - 20, 30, R.S[3], { align: 'center' });
  hint('TAP TO CONTINUE', L.TABS - 14);
}
const fmtN = (n, p) => p ? (n * 100).toFixed(1).replace(/\.0$/, '') + '%' : fmt(Math.round(n));

function toCard() {
  RV.phase = 'card'; RV.cardT = A.t;
  const d = RV.data;
  const best = d.best || d.mod;
  const r = d.best ? d.best.r : d.mod ? d.mod.t + 1 : d.roll?.give.key === 'mythic' ? 5 : 2;
  const col = d.best ? rc(d.best.r) : d.mod ? TIER_COL[d.mod.t] : R.G[3];
  burst(A.W / 2, A.L.FIELD + (A.L.TABS - A.L.FIELD) * 0.42 - 10, [col, WHITE, col], 20 + r * 10, 70 + r * 15);
  if (d.jackpot) burst(A.W / 2, A.L.FIELD + 40, [R.G[3], R.G[2], WHITE], 80, 140, true);
  A.sfx(d.jackpot ? 'victory' : r >= 4 ? 'level' : r >= 3 ? 'epic' : 'chest');
  if (!best && RV.kind === 'chest') A.sfx(d.gold || d.tokens ? 'coin' : 'deny');
}

function tap() {
  const d = RV.data;
  if (RV.phase === 'spin') { toCard(); return; }
  if (A.t - (RV.cardT || RV.t0) < 0.25) return; // no accidental double-tap through the reveal
  if (RV.kind === 'chest' && RV.phase === 'card' && (d.items?.length || 0) > (d.best ? 1 : 0)) { RV.phase = 'fan'; RV.fanT = A.t; A.sfx('deal'); return; }
  if (RV.kind === 'chest' && RV.phase === 'fan' && A.t - RV.fanT < Math.min(2, (d.items.length) * 0.04 + 0.2)) { RV.fanT = -99; return; }
  close();
}
function close() { A.modal = null; RV.kind = null; A.sfx('ui'); RV.data?.onClose?.(); }

registerModal('reveal', { draw });
