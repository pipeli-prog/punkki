// Doors and room transitions (DESIGN §15.3 "door transitions").
//   choose  : doors rise in with dust, stand ajar with a sliver of tinted light, press = opens a crack more
//   walk    : (2.1 s, tap skips) 1 choice: chosen door pulses, the other slams (dust, thud), the chosen one swings
//             open in pixel frames and spills light · 2 walk in: nearest-neighbour camera push into the doorway with
//             head-bob, footsteps, motes, darkening edges · 3 descend: first-person stairwell, torches passing,
//             depth tick · 4 arrive: light at the bottom of the stairs swallows the screen
//   arrive  : the new room lands with a camera bounce + dust, a "ROOM 5 · ELITE" banner slides through and each
//             door type has its own arrival flavour (embers, sparkles, motes…)
//   start   : the title's DESCEND pushes into the cellar archway and down the stairs with the biome card
// Door types are a registry: DOOR[type] = { name, icon, col, glow, ramp, parts: [colours], flavour(t) }.
import { RAMPS, INK, WHITE } from '../gfx/palette.js';
import { compile, drawSprite } from '../gfx/sprite.js';
import { PROP } from '../art/sprites.js';
import { drawTorches } from '../gfx/bg.js';
import { BIOMES } from '../data/biomes.js';
import { DOOR_STYLES } from '../content/bkit/bg.js';
import { textWidth as textW } from '../gfx/font.js';
import { A, rect, text, icon, region, alpha, ease, clamp, fitText } from './kit.js';
import { FX, spark, shake, flash, puff, ring } from './fx.js';
import { doorsAfter, modeOf, RUNFLOW } from '../sim/runflow.js';
export const depthLabel = (G, room) => (modeOf(G).label || RUNFLOW.modes.biome.label)(G, room);

const R = RAMPS;
const rnd = (a, b) => a + Math.random() * (b - a);

export const DOOR = {
  fight: { name: 'FIGHT', icon: 'swords', col: WHITE, glow: R.G[3], ramp: 'O', parts: [R.O[3], R.G[3], R.O[2]] },
  elite: { name: 'ELITE', icon: 'eliteSkull', col: R.R[3], glow: R.R[2], ramp: 'R', parts: [R.R[3], R.O[2], R.O[3]] },
  treasure: { name: 'TREASURE', icon: 'chestSmall', col: R.G[3], glow: R.G[3], ramp: 'G', parts: [R.G[3], WHITE, R.G[2]] },
  shrine: { name: 'SHRINE', icon: 'fountain', col: R.B[3], glow: R.B[3], ramp: 'B', parts: [R.B[3], WHITE, R.B[2]] },
  event: { name: 'EVENT', icon: 'question', col: R.V[3], glow: R.V[3], ramp: 'V', parts: [R.V[3], R.V[2], WHITE] },
  mini: { name: 'MINI-BOSS', icon: 'skull', col: R.O[3], glow: R.O[2], ramp: 'O', parts: [R.O[3], R.R[2]] },
  boss: { name: 'BOSS', icon: 'skull', col: R.R[3], glow: R.R[2], ramp: 'R', parts: [R.R[3], R.V[2]] },
  merchant: { name: 'MERCHANT', icon: 'bag', col: R.G[3], glow: R.G[2], ramp: 'G', parts: [R.G[3], WHITE] },
};
const info = type => DOOR[type] || DOOR.fight;

const DS = { doorsT: -9, walkT: -9, arriveT: -9, arriveType: 'fight', cues: new Set(), stepN: 0 };
const cue = n => (DS.cues.has(n) ? false : (DS.cues.add(n), true));

export function doorsEvent(ev) {
  const G = A.game;
  switch (ev.type) {
    case 'doors': DS.doorsT = A.t; DS.cues = new Set(); break;
    case 'walk': DS.cues = new Set(); DS.stepN = 0; break;
    case 'descend': DS.cues = new Set(); DS.stepN = 0; A.sfx('door'); break;
    case 'skipwalk': A.sfx('whooshin'); break;
    case 'arrive': {
      const t = G.run.type, d = info(t);
      DS.arriveT = A.t; DS.arriveType = t;
      flash(R[d.ramp][3], 0.75);
      const L = A.L;
      for (let i = 0; i < 7; i++) puff(10 + i * (A.W - 20) / 6, L.FLOOR + 8 + (i % 2) * 20, 2, R.S[3]);
      A.sfx('land');
      if (t === 'elite') { shake(2); A.sfx('rumble'); }
      break;
    }
  }
}

// ---------------------------------------------------------------- layout + painting
// Wall doors (DESIGN §1, single-door flow): the door(s) of the current room sit in the back wall's arches.
// Positions come from the background (canvas.doors, painted by the biome generator) or the default arches.
export function wallCount(run) { return run ? Math.min(3, doorsAfter(run).length) : 0; }
export function archesFor(W, L, n) {
  const h = Math.round(L.FLOOR * 0.5), w = n >= 3 ? 30 : 34;
  const cxs = n >= 3 ? [0.21, 0.5, 0.79] : n === 2 ? [0.3, 0.7] : [0.5];
  return cxs.map(f => { const cx = Math.round(W * f); return { cx, w, h, x: Math.round(cx - w / 2), y: L.FLOOR - h }; });
}
export function doorLayout() {
  const { W, L, game: G } = A;
  const run = G.run;
  const list = run.phase === 'doors' || run.phase === 'walk' ? run.doors.map((d, i) => ({ ...d, i })) : doorsAfter(run);
  const n = list.length, bgd = wallView.bgDoors;
  const arches = bgd && bgd.length === n ? bgd : archesFor(W, L, n);
  return list.map((d, i) => ({ ...d, i, ...arches[i], own: !(bgd && bgd.length === n), x: arches[i].x, y: arches[i].y, w: arches[i].w, h: arches[i].h, cx: arches[i].cx }));
}
export const wallView = { bgDoors: null, bg: null };
// door "hint" per room type (glow colour under a closed single door)
const hintOf = d => (d.type === 'event' && d.ev && EVENT_DOOR[d.ev]) || info(d.type);
export const EVENT_DOOR = {}; // ev → { name, icon } (modes pack fills it)

const inArchR = (xx, yy, r) => { const dy = Math.max(0, r - yy); return Math.abs(xx - r + 0.5) <= Math.sqrt(Math.max(0, r * r - dy * dy)); };

// open: 0 closed … 1 wide open (quantised to pixel frames by the caller)
function paintDoor(ctx, d, inf, open) {
  const S = R.S, F = R.F, T = R[inf.ramp], ds = DOOR_STYLES[A.game?.biome?.doorStyle ?? BIOMES[A.game?.run?.biome]?.doorStyle]; // biome door style (ice gate, temple slab, portcullis, rift portal)
  const { x, y, w, h } = d, r = w / 2;
  const px = (xx, yy, c) => { ctx.fillStyle = c; ctx.fillRect(x + xx, y + yy, 1, 1); };
  const inArch = (xx, yy) => yy >= 0 && yy < h && xx >= 0 && xx < w && inArchR(xx, yy, r);
  // stone frame
  for (let yy = -3; yy < h; yy++) for (let xx = -3; xx < w + 3; xx++) {
    if (!inArchR(xx + 3, yy + 3, r + 3) || inArch(xx, yy)) continue;
    px(xx, yy, ds?.frame ? ds.frame(xx, yy, w, h) : yy === -3 || !inArchR(xx + 3, yy + 2, r + 3) ? S[3] : (xx + yy) % 7 === 0 ? S[1] : S[2]);
  }
  // interior: dark passage, light rising from the stairs below, tinted by the door type
  for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
    if (!inArch(xx, yy)) continue;
    const depth = yy / h, dist = Math.abs(xx - w / 2 + 0.5) / (w / 2);
    const l = (depth - 0.28) * 1.7 - dist * dist * 0.9;
    let c = l > 0.8 ? T[3] : l > 0.5 ? T[2] : l > 0.25 ? T[1] : l > 0.05 ? S[0] : INK;
    const fromB = h - 1 - yy; // step edges, closer together further down the stairwell
    if (depth > 0.5 && [2, 6, 9, 11, 13, 14].includes(fromB) && dist < 0.8) c = l > 0.5 ? T[1] : INK;
    if (dist > 0.82 && depth > 0.3) c = INK;
    px(xx, yy, c);
  }
  // door leaf swinging inward on its left hinge: narrows (cos) and its far edge shrinks (perspective)
  const th = open * Math.PI * 0.47, lw = Math.round(w * Math.cos(th)), edge = 1 - 0.2 * Math.sin(th), cy = h * 0.55;
  const dark = open > 0.5;
  for (let c = 0; c < lw; c++) {
    const u = lw <= 1 ? 0 : c / (lw - 1), sc = 1 - (1 - edge) * u, ox = Math.min(w - 1, Math.floor(u * (w - 1)));
    for (let yy = -2; yy < h; yy++) {
      const oy = Math.round(cy + (yy - cy) / sc);
      if (!inArch(ox, oy)) continue;
      if (ds?.leaf) { const lc = ds.leaf(ox, oy, w, h, dark); if (lc != null) px(c, yy, c === lw - 1 && open > 0 ? S[3] : lc); continue; }
      const plank = Math.floor(ox / 6);
      let col = ox % 6 === 0 ? F[0] : plank % 2 ? F[1] : F[2];
      if (dark && col === F[2]) col = F[1];
      if (oy === Math.round(h * 0.28) || oy === Math.round(h * 0.72)) col = S[1];
      if (oy === Math.round(h * 0.28) + 1 || oy === Math.round(h * 0.72) + 1) col = INK;
      if (c === lw - 1 && open > 0) col = F[3];
      px(c, yy, col);
    }
  }
  if (open < 0.3 && !ds?.noHandle) { ctx.fillStyle = R.G[2]; ctx.fillRect(x + lw - 9, y + h / 2, 4, 4); ctx.fillStyle = INK; ctx.fillRect(x + lw - 8, y + h / 2 + 1, 2, 2); }
}

const doorCache = new Map();
function doorCanvas(d, inf, open) {
  const key = `${d.type}-${d.w}-${d.h}-${Math.round(open * 20)}-${A.game?.biome?.doorStyle ?? BIOMES[A.game?.run?.biome]?.doorStyle}`;
  let c = doorCache.get(key);
  if (!c) {
    c = document.createElement('canvas'); c.width = d.w + 8; c.height = d.h + 5;
    paintDoor(c.getContext('2d'), { ...d, x: 4, y: 4 }, inf, open);
    doorCache.set(key, c);
  }
  return c;
}

// light spilling out of an open door across the floor toward the viewer
function lightSpill(d, inf, open, a = 1) {
  const { ctx, L } = A;
  if (open <= 0) return;
  const T = R[inf.ramp], top = d.y + d.h, len = Math.round((L.PANEL - top) * Math.min(1, open * 1.4));
  const x0 = d.x + Math.round(d.w * (1 - Math.cos(open * Math.PI * 0.47))) * 0, x1 = d.x + d.w;
  for (let i = 0; i < len; i++) {
    const k = i / Math.max(1, len), spread = Math.round(i * 0.55);
    ctx.globalAlpha = a * open * (0.32 - 0.25 * k);
    ctx.fillStyle = k < 0.3 ? T[3] : T[2];
    ctx.fillRect(x0 - spread, top + i, x1 - x0 + spread * 2, 1);
  }
  ctx.globalAlpha = 1;
}

// Door leaf only (planks, iron bands, ring), clipped to the arch; swings inward on its left hinge.
const leafCache = new Map();
function leafCanvas(d, open, ramp = 'F') {
  const dsn = A.game?.biome?.doorStyle ?? BIOMES[A.game?.run?.biome]?.doorStyle, ds = DOOR_STYLES[dsn];
  const key = `${d.w}-${d.h}-${Math.round(open * 20)}-${ramp}-${dsn}`;
  let c = leafCache.get(key);
  if (c) return c;
  c = document.createElement('canvas'); c.width = d.w; c.height = d.h;
  const g = c.getContext('2d'), F = R[ramp], S = R.S, w = d.w, h = d.h, r = w / 2;
  const px = (xx, yy, col) => { g.fillStyle = col; g.fillRect(xx, yy, 1, 1); };
  const th = open * Math.PI * 0.47, lw = Math.round(w * Math.cos(th)), edge = 1 - 0.2 * Math.sin(th), cy = h * 0.55;
  for (let col = 0; col < lw; col++) {
    const u = lw <= 1 ? 0 : col / (lw - 1), sc = 1 - (1 - edge) * u, ox = Math.min(w - 1, Math.floor(u * (w - 1)));
    for (let yy = 0; yy < h; yy++) {
      const oy = Math.round(cy + (yy - cy) / sc);
      if (oy < 0 || oy >= h || !inArchR(ox, oy, r)) continue;
      if (ds?.leaf) { const lc = ds.leaf(ox, oy, w, h, open > 0.5); if (lc != null) px(col, yy, col === lw - 1 && open > 0 ? S[3] : lc); continue; } // biome door style
      const plank = Math.floor(ox / 6);
      let cc = ox % 6 === 0 ? F[0] : plank % 2 ? F[1] : F[2];
      if ((ox % 6 === 3) && (oy * 7 + plank * 3) % 11 === 0) cc = F[0]; // grain
      if (open > 0.5 && cc === F[2]) cc = F[1];
      const b1 = Math.round(h * 0.3), b2 = Math.round(h * 0.74);
      if (oy === b1 || oy === b2) cc = S[2];
      if (oy === b1 + 1 || oy === b2 + 1) cc = INK;
      if ((oy === b1 || oy === b2) && ox % 6 === 2) cc = S[3]; // rivets
      if (!inArchR(ox, oy - 1, r) && oy > 0) cc = F[3]; // lit top rim
      if (col === lw - 1 && open > 0) cc = F[3];
      px(col, yy, cc);
    }
  }
  if (open < 0.3 && !ds?.noHandle) { g.fillStyle = INK; g.fillRect(lw - 8, Math.round(h * 0.52), 4, 4); g.fillStyle = R.G[2]; g.fillRect(lw - 7, Math.round(h * 0.52) + 1, 2, 2); }
  leafCache.set(key, c);
  return c;
}
// stone frame + dark passage for arches the background did not paint (3 doors, old generators)
const archCache = new Map();
function ownArch(d) {
  const key = `${d.w}-${d.h}`;
  let c = archCache.get(key);
  if (!c) {
    c = document.createElement('canvas'); c.width = d.w + 8; c.height = d.h + 5;
    const g = c.getContext('2d'), r = d.w / 2, S = R.S;
    const px = (xx, yy, col) => { g.fillStyle = col; g.fillRect(xx + 4, yy + 4, 1, 1); };
    for (let yy = -3; yy < d.h; yy++) for (let xx = -3; xx < d.w + 3; xx++) {
      const hole = yy >= 0 && xx >= 0 && xx < d.w && inArchR(xx, yy, r);
      if (!inArchR(xx + 3, yy + 3, r + 3)) continue;
      if (hole) { const l = yy / d.h - Math.abs(xx - r) / r * 0.5; px(xx, yy, l > 0.6 ? S[1] : l > 0.3 ? S[0] : INK); }
      else px(xx, yy, yy === -3 || !inArchR(xx + 3, yy + 2, r + 3) ? S[3] : (xx + yy) % 7 === 0 ? S[1] : S[2]);
    }
    archCache.set(key, c);
  }
  return c;
}
const PADLOCK = ['.kkk.', 'k...k', 'k...k', 'GGGGG', 'GGkGG', 'GGkGG', 'GGGGG'];
const PADLOCK_OPEN = ['.kkk..', 'k...k.', 'k.....', 'k.....', 'GGGGG.', 'GGkGG.', 'GGkGG.', 'GGGGG.'];

// One wall door. o: { open 0..1, locked, unlockT, ready, pulse, dim, sign, label, hint }
function drawWallDoor(d, o = {}) {
  const { ctx } = A;
  const inf = hintOf(d), T = R[inf.ramp || 'O'];
  if (d.own) ctx.drawImage(ownArch(d), d.x - 4, d.y - 4);
  const open = o.open || 0;
  // light from the stairs behind it: leaks under the door once unlocked, floods out as it opens
  const leak = o.locked ? 0 : open > 0 ? 1 : 0.35 + 0.25 * Math.sin(A.t * 3 + d.i);
  if (leak > 0) {
    alpha(Math.min(1, leak + 0.3), () => { rect(d.x + 2, d.y + d.h - 2, d.w - 4, 2, T[3]); });
    alpha(leak * 0.6, () => { for (let i = 0; i < 6; i++) rect(d.x - 2 - i * 2, d.y + d.h + i, d.w + 4 + i * 4, 1, i < 2 ? T[3] : T[2]); });
    if (open > 0) lightSpill(d, inf, open, 1);
  }
  ctx.drawImage(leafCanvas(d, open, o.leaf || 'F'), d.x + (o.dx || 0), d.y);
  // unlocked: light shines through the plank seams
  if (!o.locked && open === 0 && leak > 0) alpha(0.25 + 0.35 * leak, () => { for (let sx = 6; sx < d.w - 2; sx += 6) rect(d.x + sx, d.y + Math.round(d.h * 0.45), 1, Math.round(d.h * 0.5) - 2, T[3]); });
  // pulse when ready: the leaf's rim glows
  if (o.ready && open === 0) {
    const k = 0.25 + 0.25 * Math.sin(A.t * 4 + d.i);
    alpha(k, () => { const r = d.w / 2; for (let yy = 0; yy < d.h; yy += 1) { const dy = Math.max(0, r - yy), hw = Math.sqrt(Math.max(0, r * r - dy * dy)); rect(Math.round(d.cx - hw), d.y + yy, 1, 1, T[3]); rect(Math.round(d.cx + hw - 1), d.y + yy, 1, 1, T[3]); } rect(d.x + 3, d.y, d.w - 6, 1, T[3]); });
    // hints: sparkles for loot, embers for an elite, motes for shrines/events
    if (Math.random() < 0.25) FX.parts.push({ x: d.x + rnd(3, d.w - 3), y: d.y + d.h - 1, vx: rnd(-6, 6), vy: rnd(-22, -8), g: d.type === 'treasure' ? 30 : -4, life: rnd(0.4, 0.9), max: 0, c: inf.parts[Math.floor(Math.random() * inf.parts.length)], s: 1, plus: d.type === 'treasure' && Math.random() < 0.3 });
  }
  // padlock (pops off on unlock)
  const lx = Math.round(d.cx), ly = Math.round(d.y + d.h * 0.62);
  if (o.locked) drawSprite(ctx, PADLOCK, lx, ly);
  else if (o.unlockT != null && o.unlockT < 0.9) {
    // the padlock springs open, jumps off and tumbles to the floor
    const t = o.unlockT, x = lx + t * 26 * (d.i % 2 ? -1 : 1), y = ly - 46 * t + 110 * t * t;
    if (t < 0.12) { alpha(1 - t / 0.12, () => rect(lx - 6, ly - 12, 12, 12, WHITE)); }
    alpha(1 - Math.max(0, t - 0.6) / 0.3, () => drawSprite(ctx, t < 0.08 ? PADLOCK : PADLOCK_OPEN, Math.round(x), Math.round(y)));
  }
  // sign above (choices, bosses) — the single door keeps its surprise and only hints
  if (o.sign) {
    const px = d.cx, py = d.y - 10;
    rect(px - 8, py - 7, 16, 14, INK); rect(px - 7, py - 6, 14, 12, R.S[2]); rect(px - 7, py - 6, 14, 1, R.S[3]);
    rect(px - 1, py + 7, 2, 3, INK);
    icon(inf.icon, px, py + 5);
  }
  if (o.label) { // name under each door, fitted to its half of the wall (two-word names stack on two lines)
    const maxW = Math.round(A.W / (o.n || 2)) - 14, by = d.y + d.h + 4 + Math.round(Math.sin(A.t * 4 + d.i * 2)), col = inf.col === WHITE ? R.G[3] : inf.col;
    const words = inf.name.split(' ');
    if (textW(inf.name) > maxW && words.length > 1) { text(fitText(words[0], maxW), d.cx, by, col, { align: 'center' }); text(fitText(words.slice(1).join(' '), maxW), d.cx, by + 8, col, { align: 'center' }); }
    else text(fitText(inf.name, maxW), d.cx, by, col, { align: 'center' });
  }
  if (o.dim) alpha(o.dim, () => rect(d.x - 6, d.y - 18, d.w + 12, d.h + 30, INK));
  // TAP hint after ~2 s
  if (o.tapHint) {
    const b = Math.abs(Math.round(Math.sin(A.t * 5) * 2));
    text('TAP', d.cx, d.y + Math.round(d.h * 0.35) - b, WHITE, { align: 'center' });
  }
}

// ---------------------------------------------------------------- the door wall
const quant = (v, n = 4) => Math.round(clamp(v, 0, 1) * n) / n;
const showSign = (run, d, n) => n > 1 || d.type === 'boss' || d.type === 'mini' || d.type === 'merchant';

// Doors in the back wall, drawn right after the background (enemies stand in front of them).
// wt = walk time (s) during the choice beat of the transition, or null.
export function drawDoorsScene(wt = null) {
  const { W, L, game: G } = A;
  const run = G.run;
  if (!run) return;
  const lay = doorLayout(), n = lay.length;
  if (!n) return;
  const phase = run.phase, locked = !['doors', 'walk'].includes(phase);
  const since = A.t - DS.doorsT;
  const chosenI = phase === 'walk' ? run.doors.indexOf(run.nextDoor) : -1;
  const leaf = BIOMES[run.biome]?.doorLeaf || 'F';
  // old-style backgrounds paint one central arch: brick it up (copy the wall 3 bricks to the left) for 2-3 doors
  if (n >= 2 && lay[0].own && wallView.bg) {
    const { ctx } = A, aw = 46, ah = Math.round(L.FLOOR * 0.5) + 8, sx = Math.round(W / 2 - aw / 2), sy = L.FLOOR - ah;
    if (!lay.some(d => Math.abs(d.cx - W / 2) < 10)) ctx.drawImage(wallView.bg, sx - 42, sy, aw, ah, sx, sy, aw, ah);
  }
  for (const d of lay) {
    const sign = showSign(run, d, n);
    if (locked) { drawWallDoor(d, { locked: true, sign, leaf }); continue; }
    if (wt == null) {
      const ut = since;
      if (ut >= 0 && cue('unlock' + d.i)) { spark(d.cx, d.y + d.h * 0.62, [R.G[3], WHITE, R.G[2]], 16, 60, { g: 90 }); ring(d.cx, d.y + d.h * 0.62, R.G[3], 0.45); ring(d.cx, d.y + d.h * 0.5, WHITE, 0.3, 1.6); A.sfx('unlock'); }
      if (ut > 0.55 && cue('clatter' + d.i)) { puff(d.cx + 14 * (d.i % 2 ? -1 : 1), d.y + d.h + 3, 2, R.S[3]); A.sfx('pebble'); }
      const pressed = A.pressed && A.pressed.x === d.x - 4 && A.pressed.y === d.y - 18;
      drawWallDoor(d, { unlockT: ut, ready: true, open: pressed ? 0.12 : 0, sign, label: n > 1, n, leaf, tapHint: ut > 2 && Math.floor(A.t * 2) % 2 === 0 });
      region(d.x - 4, d.y - 18, d.w + 8, d.h + 30, { onTap: () => { if (G.chooseDoor(d.i)) A.sfx('creak'); }, button: true });
    } else {
      if (d.i === chosenI) {
        const open = quant((wt - 0.1) / 0.33, 4);
        drawWallDoor(d, { open, sign, leaf });
        if (open > 0 && cue('creak')) A.sfx('creak');
      } else {
        drawWallDoor(d, { open: 0, sign, leaf, dim: clamp((wt - 0.05) / 0.25, 0, 0.75), locked: wt > 0.08 });
        if (wt > 0.04 && cue('slam' + d.i)) { puff(d.cx, d.y + d.h, 2, R.S[3]); A.sfx('thud'); }
      }
    }
  }
  // (no caption: the door signs say what waits behind each door)
}

// ---------------------------------------------------------------- walk / descend
let buf = null;
function fieldBuffer() {
  const { W, L } = A;
  if (!buf || buf.width !== W || buf.height !== L.PANEL) { buf = document.createElement('canvas'); buf.width = W; buf.height = L.PANEL; }
  return buf;
}
function renderTo(c, fn) { const saved = A.ctx; A.ctx = c.getContext('2d'); A.ctx.imageSmoothingEnabled = false; try { fn(); } finally { A.ctx = saved; } }

// nearest-neighbour push from the whole field (z = 1) into the focus point
function push(src, fx, fy, z, bob, k) {
  const { ctx, W, L } = A;
  const cx = fx + (W / 2 - fx) * ease.inOut(k), cy = fy + (L.PANEL * 0.48 - fy) * ease.inOut(k) + bob;
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = INK; ctx.fillRect(0, 0, W, L.PANEL);
  ctx.drawImage(src, Math.round(cx - fx * z), Math.round(cy - fy * z), Math.round(W * z), Math.round(L.PANEL * z));
}

// darkening edges (stepped vignette, thickness 0..1)
function vignette(k, col = INK) {
  const { ctx, W, L } = A;
  if (k <= 0) return;
  const n = 6, m = Math.round(k * W * 0.32);
  ctx.fillStyle = col;
  for (let i = 0; i < n; i++) {
    const t = Math.round(m * (1 - i / n));
    ctx.globalAlpha = 0.16 + 0.04 * i * k;
    ctx.fillRect(0, 0, t, L.PANEL); ctx.fillRect(W - t, 0, t, L.PANEL);
    ctx.fillRect(0, 0, W, Math.round(t * 0.7)); ctx.fillRect(0, L.PANEL - Math.round(t * 0.7), W, Math.round(t * 0.7));
  }
  ctx.globalAlpha = 1;
}

function motes(cols, n = 1, area = null) {
  const { W, L } = A;
  for (let i = 0; i < n; i++) FX.parts.push({ x: rnd(0, W), y: rnd(L.FIELD, L.PANEL), vx: rnd(-6, 6), vy: rnd(-10, 4), g: 0, life: rnd(0.4, 0.8), max: 0, c: cols[Math.floor(Math.random() * cols.length)], s: 1 });
}

function bands(ctx, cx, cy, r, color, steps, a) {
  ctx.fillStyle = color;
  for (let i = 0; i < steps; i++) {
    ctx.globalAlpha = a;
    const rr = r * (1 - i / steps);
    for (let y = -rr; y <= rr; y++) { const hw = Math.round(Math.sqrt(rr * rr - y * y)); ctx.fillRect(Math.round(cx - hw), Math.round(cy + y), hw * 2, 1); }
  }
  ctx.globalAlpha = 1;
}

// First-person stairwell. travel = steps descended (float), light = 0..1 exit glow, ramp = tint letter.
// Faked perspective per scanline: floor rows map to a depth z = K / (y - vy); the stair pattern repeats every
// step along that depth, so steps stream toward the viewer as `travel` grows. Walls get perspective joints.
// Biomes restyle the stairwell: biome.stairs = 'name' → STAIR_STYLE[name] = { wall: 'S', light: 'B', torch: rows, glow: [outer, inner] }
export const STAIR_STYLE = {};
function drawStairs(travel, ramp, light, bob) {
  const { ctx, W, L } = A;
  const ss = STAIR_STYLE[BIOMES[A.game?.run?.biome]?.stairs];
  const S = R[ss?.wall || 'S'], T = R[ss?.light && ramp === 'O' ? ss.light : ramp], P = L.PANEL;
  const vx = Math.round(W / 2), vy = Math.round(P * 0.36) + bob;
  const K = P * 0.32, C = P * 0.3, Wk = W * 0.3;
  ctx.fillStyle = S[1]; ctx.fillRect(0, 0, W, P);
  // wall courses (horizontal mortar converging on the vanishing point)
  ctx.fillStyle = S[0];
  for (let j = -9; j <= 9; j++) {
    if (!j) continue;
    for (let x = 0; x < W; x += 1) { const dx = Math.abs(x - vx); if (dx > 3) ctx.fillRect(x, Math.round(vy + j * dx * 0.13), 1, 1); }
  }
  // vertical joints at depths along the walls, streaming past
  const frac = travel - Math.floor(travel);
  for (let i = 12; i >= 0; i--) {
    const z = i + 1 - frac * 1 + 0.25;
    if (z <= 0.3) continue;
    const off = Wk / z, y0 = Math.round(vy - C / z), y1 = Math.round(vy + K / z);
    ctx.fillStyle = (i + Math.floor(travel)) % 2 ? S[0] : S[2];
    for (const sgn of [-1, 1]) { const x = Math.round(vx + sgn * off); if (x >= 0 && x < W) ctx.fillRect(x, Math.max(0, y0), 1, Math.min(P, y1) - Math.max(0, y0)); }
  }
  // ceiling and floor spans, row by row
  for (let y = 0; y < P; y++) {
    if (y < vy - 1) {
      const z = C / (vy - y), hw = Math.round(Wk / z);
      ctx.fillStyle = INK; ctx.globalAlpha = 0.9; ctx.fillRect(vx - hw, y, hw * 2, 1); ctx.globalAlpha = 1;
    } else if (y > vy + 1) {
      const z = K / (y - vy), hw = Math.round(Wk / z);
      const pos = z + travel, f = pos - Math.floor(pos);
      let c;
      if (f < 0.1) c = z > 5 ? T[2] : S[3];          // nosing catches the light
      else if (f < 0.62) c = z > 5 ? T[1] : z > 2.5 ? S[2] : S[2];
      else c = f < 0.8 ? S[0] : INK;                    // drop to the next step
      ctx.fillStyle = c; ctx.fillRect(vx - hw, y, hw * 2, 1);
      if (f >= 0.1 && f < 0.62 && z < 3) { ctx.fillStyle = S[1]; ctx.fillRect(vx - hw, y, 2, 1); ctx.fillRect(vx + hw - 2, y, 2, 1); }
    }
  }
  // exit light at the far end
  bands(ctx, vx, vy + 2, 22 + light * 30, T[2], 4, 0.1 + light * 0.08);
  bands(ctx, vx, vy + 2, 7 + light * 12, T[3], 3, 0.2 + light * 0.1);
  // torches on alternating walls, passing by
  const torch = compile(ss?.torch || PROP.torch);
  for (let i = 0; i < 6; i++) {
    const idx = Math.floor(travel / 2) + i, z = idx * 2 - travel + 0.9;
    if (z < 0.3 || z > 11) continue;
    const sgn = idx % 2 ? 1 : -1;
    const x = vx + sgn * (Wk * 0.94) / z, y = vy - (C * 0.35) / z;
    const sc = clamp(Math.round(2.6 / z), 1, 5);
    const fl = Math.sin(A.t * 9 + idx) * 0.5 + 0.5;
    bands(ctx, x, y - 4 * sc, (9 + fl * 2) * sc, ss?.glow?.[0] || R.O[2], 3, 0.1);
    bands(ctx, x, y - 4 * sc, 3.5 * sc, ss?.glow?.[1] || R.G[3], 2, 0.16);
    ctx.drawImage(torch, Math.round(x - torch.width * sc / 2), Math.round(y - torch.height * sc), torch.width * sc, torch.height * sc);
    if (Math.random() < 0.25 * sc) FX.parts.push({ x: x + rnd(-1, 1) * sc, y: y - 7 * sc, vx: rnd(-6, 6), vy: rnd(-30, -10), g: 0, life: rnd(0.2, 0.4), max: 0, c: R.O[3], s: 1 });
  }
  vignette(0.7);
}

function depthTick(from, to, k, y) {
  const { W, ctx } = A;
  const roll = clamp((k - 0.45) / 0.15, 0, 1);
  text('DEPTH', W / 2, y - 9, R.S[3], { align: 'center' });
  ctx.save(); ctx.beginPath(); ctx.rect(0, y - 1, W, 16); ctx.clip();
  text(from, W / 2, y - Math.round(roll * 16), WHITE, { align: 'center', scale: 2 });
  text(to, W / 2, y + 16 - Math.round(roll * 16), R.G[3], { align: 'center', scale: 2 });
  ctx.restore();
  if (roll > 0 && cue('tick')) A.sfx('tick');
}

function exitLight(k, ramp) {
  const { ctx, W, L } = A;
  if (k <= 0) return;
  const r = ease.in(k) * W * 1.3, T = R[ramp];
  bands(ctx, W / 2, L.PANEL * 0.34 + 14, r, T[3], 1, 1);
  bands(ctx, W / 2, L.PANEL * 0.34 + 14, r * 0.7, WHITE, 1, 0.9);
}

// Draws the whole transition (both kinds). Called by fight.js while run.phase === 'walk'.
export function drawWalk(bg) {
  const { ctx, W, L, game: G } = A;
  const run = G.run, t = run.walkMax - run.phaseT;
  const start = run.walkKind === 'start';
  const inf = info(run.next), ramp = start ? 'O' : inf.ramp;
  const P1 = start ? 0 : 0.45, P2 = start ? 0.55 : 1.1, P3 = start ? 1.55 : 1.85;
  const steps = (tt, every) => { const n = Math.floor(tt / every); if (n > DS.stepN) { DS.stepN = n; A.sfx('step'); } };
  if (t < P1) {
    // 1. choice: the scene itself (shaken with the field by the caller)
    ctx.drawImage(bg, 0, 0); drawTorches(ctx, W, L, A.t, 0, A.game.run?.biome || 1);
    drawDoorsScene(t);
    return;
  }
  if (t < P2) {
    // 2. walk in: camera push with head-bob
    const k = (t - P1) / (P2 - P1);
    const src = fieldBuffer();
    let fx, fy;
    if (start) { fx = W / 2; fy = L.FLOOR - Math.round((L.FLOOR) * 0.25); renderTo(src, () => { A.ctx.drawImage(bg, 0, 0); drawTorches(A.ctx, W, L, A.t, 0, A.game.run?.biome || 1); }); }
    else {
      const lay = doorLayout(), d = lay[Math.max(0, run.doors.indexOf(run.nextDoor))] || lay[0];
      fx = d.cx; fy = d.y + d.h * 0.6;
      renderTo(src, () => { A.ctx.drawImage(bg, 0, 0); drawTorches(A.ctx, W, L, A.t, 0, A.game.run?.biome || 1); drawDoorsScene(P1 - 0.001); });
    }
    const z = 1 + (start ? 7 : 6) * ease.in(k);
    const bob = Math.round(Math.abs(Math.sin(k * Math.PI * 3)) * -2 * (1 - k * 0.5));
    push(src, fx, fy, z, bob, k);
    steps(t - P1, (P2 - P1) / 3);
    vignette(0.2 + k * 0.8);
    if (Math.random() < 0.6) motes(inf.parts, 1);
    if (k > 0.82) alpha((k - 0.82) / 0.18, () => rect(0, 0, W, L.PANEL, INK));
    if (start) drawBiomeCard(k * 0.4);
    return;
  }
  // 3. descend
  const k3 = clamp((t - P2) / (P3 - P2), 0, 1), k4 = clamp((t - P3) / (run.walkMax - P3), 0, 1);
  const travel = (t - P2) * 5.2;
  const bob = Math.round(Math.sin(travel * Math.PI) * 1.5);
  steps(travel, 1.6);
  if (cue('drone')) A.sfx('descend');
  drawStairs(travel, ramp, k3, bob);
  if (t - P2 < 0.12) alpha(1 - (t - P2) / 0.12, () => rect(0, 0, W, L.PANEL, INK));
  if (start) drawBiomeCard(0.4 + k3 * 0.6);
  else depthTick(depthLabel(G, run.room), depthLabel(G, run.room + 1), k3, L.FIELD + 22);
  // 4. arrive: the exit light swallows the screen
  exitLight(k4, ramp);
}

function drawBiomeCard(k) {
  const { W, L, game: G } = A;
  const abyss = G.run.mode === 'abyss';
  const name = abyss ? 'THE ABYSS' : (BIOMES[G.run.biome]?.name || 'THE DEPTHS').toUpperCase();
  const a = clamp(k * 3, 0, 1);
  alpha(a, () => {
    text(abyss ? 'ENDLESS' : `BIOME ${G.run.biome}`, W / 2, L.FIELD + 14, R.S[3], { align: 'center' });
    text(name, W / 2, L.FIELD + 24, R.G[3], { align: 'center', scale: name.length > 12 ? 1 : 2 });
    text(`DEPTH ${depthLabel(G, 1)}`, W / 2, L.FIELD + 44, WHITE, { align: 'center' });
  });
}

// ---------------------------------------------------------------- arrival
// camera bounce (px) for the first moment in a new room
export function arrivalOffset() {
  const t = A.t - DS.arriveT;
  if (t < 0 || t > 0.5) return 0;
  return Math.round(4 * Math.exp(-t * 9) * Math.cos(t * 28));
}

const FLAVOUR = {
  fight: (t, W, L) => { if (Math.random() < 0.5) for (const x of [W * 0.12, W * 0.88]) FX.parts.push({ x: x + rnd(-3, 3), y: L.FLOOR * 0.62 - 10, vx: rnd(-12, 12), vy: rnd(-40, -15), g: 10, life: rnd(0.3, 0.7), max: 0, c: Math.random() < 0.5 ? R.O[3] : R.G[3], s: 1 }); },
  elite: (t, W, L) => { for (let i = 0; i < 2; i++) FX.parts.push({ x: rnd(0, W), y: L.PANEL - rnd(0, 20), vx: rnd(-8, 8), vy: rnd(-50, -20), g: -10, life: rnd(0.6, 1.1), max: 0, c: Math.random() < 0.6 ? R.R[3] : R.O[2], s: 1 }); },
  treasure: (t, W, L) => { for (let i = 0; i < 2; i++) FX.parts.push({ x: rnd(0, W), y: L.FIELD + rnd(0, 10), vx: rnd(-6, 6), vy: rnd(20, 50), g: 20, life: rnd(0.6, 1.2), max: 0, c: Math.random() < 0.5 ? R.G[3] : WHITE, s: 1, plus: Math.random() < 0.25 }); },
  shrine: (t, W, L) => { if (Math.random() < 0.8) FX.parts.push({ x: rnd(10, W - 10), y: L.PANEL - rnd(0, 30), vx: rnd(-4, 4), vy: rnd(-30, -12), g: -4, life: rnd(0.8, 1.4), max: 0, c: Math.random() < 0.5 ? R.B[3] : WHITE, s: 1 }); },
  event: (t, W, L) => { const a = t * 6 + Math.random() * 6.28, r = rnd(20, 60); FX.parts.push({ x: W / 2 + Math.cos(a) * r, y: L.FLOOR + 20 + Math.sin(a) * r * 0.4, vx: -Math.sin(a) * 30, vy: Math.cos(a) * 12, g: 0, life: rnd(0.4, 0.8), max: 0, c: Math.random() < 0.6 ? R.V[3] : R.V[2], s: 1 }); },
};
export function registerFlavour(type, fn) { FLAVOUR[type] = fn; }

// banner + flavour, drawn over the battlefield (screen layer)
export function drawArrival() {
  const { ctx, W, L, game: G } = A;
  const run = G.run, t = A.t - DS.arriveT;
  if (t < 0 || t > 1.9 || !run) return;
  const type = DS.arriveType;
  if (t < 1.2) FLAVOUR[type]?.(t, W, L);
  if (type === 'elite' && t < 0.8) { const a = 0.3 * (1 - t / 0.8) * (0.6 + 0.4 * Math.sin(t * 20)); vignette(0.4 * (1 - t / 0.8), R.R[1]); alpha(a, () => rect(0, 0, W, L.PANEL, R.R[0])); }
  if (type === 'boss' || type === 'mini') return;
  // "ROOM 5 · ELITE" banner: slides in from the left, holds, slides out to the right
  const inK = ease.out(clamp((t - 0.15) / 0.22, 0, 1)), outK = ease.in(clamp((t - 1.45) / 0.25, 0, 1));
  if (inK <= 0 || outK >= 1) return;
  if (inK > 0 && cue('banner' + DS.arriveT)) A.sfx('whooshin');
  const inf = info(type), y = L.FIELD + 18, h = 15;
  const evInf = type === 'event' && run.ev && EVENT_DOOR[run.ev];
  const label = `ROOM ${run.room} · ${type === 'fight' ? 'FIGHT' : (evInf || inf).name}`;
  const off = Math.round(-W * (1 - inK) + W * outK);
  rect(off, y, W, h, INK);
  rect(off, y, W, 1, inf.glow); rect(off, y + h - 1, W, 1, inf.glow);
  alpha(0.25, () => rect(off, y + 1, W, h - 2, R[inf.ramp][0]));
  icon(inf.icon, off + W / 2 - 4 - Math.round(textW(label) / 2) - 6, y + 12, { outline: false });
  text(fitText(label, W - 26), off + W / 2 + 4, y + 4, inf.col === WHITE ? R.G[3] : inf.col, { align: 'center', outline: false });
}
