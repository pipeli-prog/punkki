// Fight screen: battlefield (background, enemies, telegraphs, statuses), overlays for intro / doors / boons /
// clear / death / victory, and combat input.
import { RAMPS, INK, WHITE, UI, RARITY } from '../gfx/palette.js';
import { compile, tintOf, drawSprite } from '../gfx/sprite.js';
import { drawText } from '../gfx/font.js';
import { ENEMY, ICON, SET_ICON } from '../art/sprites.js';
import { makeBackground, drawTorches } from '../gfx/bg.js';
import { fmt, RUN } from '../data/balance.js';
import { ENEMIES, AFFIXES } from '../data/enemies.js';
import { BOON_BY_ID, BOON_RARITY } from '../data/boons.js';
import { RARITIES } from '../data/items.js';
import { BIOMES } from '../data/biomes.js';
import { SETS } from '../data/sets.js';
import { A, rect, text, textWidth, icon, region, alpha, panel, button, wrap, fieldPos, ease, clamp, fitText, textBox } from './kit.js';
import { FX, drawFieldFx, drawScreenFx, drawFlash, drawDecals, drawRays, banner, floatText, spark, shake, puff, slowmo, flash } from './fx.js';
import { DOOR, drawDoorsScene, drawWalk, drawArrival, arrivalOffset, doorsEvent, wallView, wallCount, depthLabel } from './doors.js';
import { idleRows, breath, entrancePose } from './anim.js';
import { drawAmbient } from './ambient.js';
import { PHASE_VIEWS } from './screens/registry.js';
import { itemIcon } from './icons.js';
import * as C from '../sim/combat.js';

const R = RAMPS;
// biome shown behind the title screen: the one the next run starts in
const titleBiome = G => { const b = G.profile.best.biome || 1, s = G.profile.startBiome; return s && s <= b ? s : b; };
export const view = { pos: {}, bg: null, bgKey: '', ghosts: [], deathT: 0, introShown: 0, enemyFx: {} };

const BOSS_TITLE = { gravedigger: 'KEEPER OF THE DEAD', ratking: 'LORD OF THE CELLAR' };
const AFFIX_COL = { armored: R.S[3], swift: R.M[3], vampiric: R.R[3], shielded: R.B[3], enraged: R.O[3] };

// directional sprites face left; mirror the ones on the left half so they face the centre
export const FACING = new Set(['rat', 'ant', 'gravedigger']);
// Content hooks (biome packs register into these):
//   ENEMY_DECOR.push((e, g) => {})   g = { ctx, x, feet, top, w, h, t, bar, windupBar }: extra drawing per enemy (after the sprite)
//   FIELD_OVERLAYS.push((ctx, G, t) => {})   whole-field overlays drawn over enemies (darkness, fog, falling rocks)
//   enemy def `noBars: true` skips the default HP/fuse bars (the pack draws its own in ENEMY_DECOR)
export const ENEMY_DECOR = [];
export const FIELD_OVERLAYS = [];
//   SCREEN_OVERLAYS.push((G, run) => {})   screen-space UI on the battlefield in every run phase but the walk (belt, rift HUD)
export const SCREEN_OVERLAYS = [];

export function onFightEvent(ev) {
  const G = A.game, L = A.L;
  doorsEvent(ev);
  if (ev.type === 'room') { view.introShown = A.t; FX.texts.length = 0; FX.decals.length = 0; FX.drops.length = 0; }
  if (ev.type === 'death') { view.deathT = A.t; A.sfx('death'); slowmo(0.7, 0.2); flash(R.R[2], 0.6); shake(4); }
  if (ev.type === 'victory') { view.deathT = A.t; A.sfx('victory'); flash(R.G[3], 0.8); }
  if (ev.type === 'bossintro') A.sfx('boss');
  if (ev.type === 'boon') { const b = view.boonRects?.[ev.i ?? -1]; if (b) view.boonFly = { ...b, id: ev.id, t: A.t }; }
  if (ev.type === 'kill' && ev.e.id === 'chest') view.ghosts.push({ rows: ENEMY.chestOpen, x: ev.e.x, y: ev.e.y, life: 1.4, sc: 2 });
  if (ev.type === 'attack') view.enemyFx[ev.uid] = { lunge: A.t };
}

// ---------------------------------------------------------------- render
export function drawFight() {
  const { ctx, W, L, game: G } = A;
  const run = G.run;
  // run flow: the room's back wall shows the next door(s) (2 at a choice point), so the bg depends on that count
  const nDoors = wallCount(run), depth = run?.mode === 'abyss' ? (run.ext?.seg || 0) * 12 + (run.room || 0) : 0;
  const key = `${run?.room || 0}-${G.profile.stats.runs}-${run?.biome}-${nDoors}-${run?.mode}-${run?.ext?.seg || 0}`;
  if (view.bgKey !== key) {
    view.bg = makeBackground(run?.biome || titleBiome(G), W, L, (run?.room || 0) * 13 + G.profile.stats.runs * 7 + 3, { doors: nDoors === 2 ? 2 : 1, depth, bg: run?.mode === 'abyss' ? 'abyss' : undefined });
    view.bgKey = key; wallView.bgDoors = view.bg.doors || null; wallView.bg = view.bg;
  }
  if (!run) view.titleBg = view.bg;
  const walking = run?.phase === 'walk';
  ctx.save();
  ctx.translate(FX.sx, FX.sy + arrivalOffset());
  if (walking) { drawWalk(run.walkKind === 'start' && view.titleBg ? view.titleBg : view.bg); drawFieldFx(ctx); }
  else {
    ctx.drawImage(view.bg, 0, 0);
    if (run) drawDoorsScene(); // the door(s) in the back wall: locked while you fight, unlock on clear
    const since = A.t - view.introShown;
    drawTorches(ctx, W, L, A.t, run?.type === 'fight' && since < 1 ? 1 - since : 0, run?.biome || titleBiome(G));
    drawAmbient(ctx, run?.biome || titleBiome(G));
    if (run) {
      drawDecals(ctx); drawEnemies();
      drawFieldFx(ctx);
      if (run.phase === 'fight' || run.phase === 'clear') for (const f of FIELD_OVERLAYS) f(ctx, G, A.t);
      drawPlayerFx();
    }
  }
  ctx.restore();
  drawFlash(ctx);
  if (!walking) drawEdges();
  if (!run) return drawTitle();
  if (!walking) drawArrival();
  drawBossBar();
  if (!walking) for (const f of SCREEN_OVERLAYS) f(G, run);
  drawScreenFx(ctx);
  drawPhaseOverlay();
}

function drawEdges() {
  const { ctx, W, L, game: G } = A;
  const p = G.p, st = G.st;
  const edge = (c, a, th = 3) => {
    ctx.fillStyle = c;
    for (let i = 0; i < th; i++) {
      ctx.globalAlpha = a * (1 - i / th);
      ctx.fillRect(0, L.FIELD + i, W, 1); ctx.fillRect(0, L.PANEL - 1 - i, W, 1);
      ctx.fillRect(i, L.FIELD, 1, L.PANEL - L.FIELD); ctx.fillRect(W - 1 - i, L.FIELD, 1, L.PANEL - L.FIELD);
    }
    ctx.globalAlpha = 1;
  };
  if (FX.hurt > 0) edge(R.R[2], FX.hurt * 0.8, 6);
  if (G.run?.phase === 'fight' && p.hp / st.maxHp < 0.3 && !p.dead) {
    const beat = Math.max(0, Math.sin(A.t * 7)) ** 4;
    edge(R.R[1], 0.25 + beat * 0.5, 8);
  }
  if (p.frenzyT > 0) edge(R.O[2], 0.35 + 0.25 * Math.sin(A.t * 12), 4);
}

function enemyRows(e) { return ENEMY[e.sprite] || ENEMY.rat; }
// enemy/boss size factor and device-pixel snapping (main.js renders at device resolution; A.scale px per game px)
const EK = () => A.ek || 1;
const snap = v => { const S = A.scale || 1; return Math.round(v * S) / S; };
// a scaled sprite dimension rounded to whole sprite pixels (keeps every sprite pixel the same size)
const snapPx = (v, sc) => Math.max(sc, Math.round(v / sc) * sc);
// draw a sprite canvas; sink = stepped breath: the top half sinks one sprite row (exact pixels, no resampling)
function blit(img, x, y, w, h, sink) {
  const ctx = A.ctx;
  if (!sink || Math.abs(h - img.height * (w / img.width)) > 0.01) return ctx.drawImage(img, x, y, w, h);
  const n = img.height, k = h / n, m = Math.floor(n / 2);
  ctx.drawImage(img, 0, m, img.width, n - m, x, y + m * k, w, (n - m) * k);
  ctx.drawImage(img, 0, 0, img.width, m, x, y + k, w, m * k);
}

function drawEnemies() {
  const { ctx, game: G } = A;
  const t = A.t;
  view.pos = {};
  // ghosts (opened chests etc.)
  for (const g of view.ghosts) {
    g.life -= 1 / 60;
    const [x, y] = fieldPos(g.x, g.y);
    const gc = compile(g.rows), k = (g.sc || 1) * EK();
    alpha(Math.min(1, g.life * 2), () => ctx.drawImage(gc, snap(x - gc.width * k / 2), y - gc.height * k, gc.width * k, gc.height * k));
  }
  view.ghosts = view.ghosts.filter(g => g.life > 0);
  const list = [...G.enemies].filter(e => !e.dead).sort((a, b) => a.y - b.y);
  for (const e of list) {
    const base = enemyRows(e);
    const frozen = e.st.freeze > 0, stunned = e.st.stun > 0;
    const { rows, pad } = frozen || stunned ? { rows: base, pad: 0 } : idleRows(e, base, t);
    const flip = e.id === 'goldgoblin' ? e.flip : FACING.has(e.sprite) && e.x < 0.45;
    const c = compile(rows, { flip });
    let [x, feet] = fieldPos(e.x, e.y);
    let alt = e.flying ? 30 + Math.round(Math.sin(t * 3 + e.uid) * 2) : 0;
    // base size 1x/2x (bosses, minis, big objects; enemy size setting) times the device-exact 1.25 factor
    const sc = (e.boss || e.mini || e.def.big || e.id === 'chest' || e.id === 'goldgoblin' ? 2 : (A.settings?.enemySize >= 1.5 ? 2 : 1)) * EK();
    let w = c.width * sc, h = c.height * sc, dx = 0, dy = snap(pad * sc), sink = 0;
    // big bosses stand a little further forward so their head, telegraph and the boss-bar labels never collide
    if (e.boss || e.mini) feet = Math.min(A.L.PANEL - 6, Math.max(feet, Math.round(A.L.FIELD + 52 + h + alt)));
    const pose = entrancePose(G, e, { x, feet: feet - alt, w, h, W: A.W, L: A.L });
    if (pose?.hide) {
      if (pose.aura) { const r = Math.round(30 * (1 - pose.aura) + 4); ellipse(x, feet - alt - h / 2, r, r * 0.7, R.V[2], 0.8); ellipse(x, feet, Math.round(w * 0.55 * pose.aura), 3, R.V[1], 0.7); }
      continue;
    }
    // idle: stepped breathing / slime wobble / hover
    if (!frozen && !stunned && !pose) {
      if (e.sprite === 'slime' || e.sprite === 'slimelet') { const s = Math.round(Math.sin(t * 4 + e.uid) * 1) * sc; h -= s; w += s; }
      else if (!e.object) sink = breath(e, t);
    }
    if (pose) { dx += pose.dx || 0; dy += pose.dy || 0; w = snapPx(w * (pose.sx || 1), sc); h = snapPx(h * (pose.sy || 1), sc); }
    // knockback nudge after a hit
    const kb = FX.kb[e.uid];
    if (kb) { const k = (t - kb.t) / 0.16; if (k < 1) dx += Math.round(kb.dir * kb.k * (1 - k) * (1 - k)); else delete FX.kb[e.uid]; }
    // telegraph: squash while winding up
    let tint = null;
    if (e.state === 'windup') {
      const k = 1 - e.wind / e.windMax;
      h = snapPx(h * (1 - 0.16 * k), sc); w = snapPx(w * (1 + 0.08 * k), sc);
      dx = Math.round(Math.sin(t * 50) * k * 1.2);
      if (k > 0.45 && Math.floor(t * 14) % 2) tint = e.kind.unblockable ? R.V[3] : e.kind.heavy ? R.R[3] : R.O[3];
    }
    const lf = view.enemyFx[e.uid];
    if (lf && t - lf.lunge < 0.18) { const k = 1 - (t - lf.lunge) / 0.18; dy += Math.round(4 * k); h = snapPx(h * (1 + 0.12 * k), sc); }
    const age = G.time - e.born;
    // minions / splits without an entrance: quick drop-in
    if (!e.enter && age < 0.3 && !e.object) dy -= Math.round((1 - ease.out(age / 0.3)) * 14);
    const hit = G.time - e.hitT < 0.09;
    if (hit) { dy -= 1; dx += e.x < 0.5 ? -1 : 1; }
    // shadow
    shadow(x, feet, Math.max(5, Math.round(w * 0.36)));
    const bx = snap(x - w / 2) + dx, by = snap(feet - alt - h) + dy;
    if (pose?.beam) alpha(pose.beam * 0.5, () => { rect(x - 8, 0, 16, feet, R.G[3]); rect(x - 4, 0, 8, feet, WHITE); });
    // elite aura
    if (e.elite) {
      const col = AFFIX_COL[e.affix] || R.G[3];
      ellipse(x, feet, Math.round(w * 0.55), 4, col, 0.5 + 0.3 * Math.sin(t * 5));
      const glow = tintOf(rows, col, { flip });
      alpha(0.35 + 0.25 * Math.sin(t * 6), () => { for (const [ox, oy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-1, -1], [1, -1], [-1, 1], [1, 1]]) blit(glow, bx + ox, by + oy, w, h, sink); });
      if (Math.random() < 0.2) spark(bx + Math.random() * w, by + Math.random() * h, [col], 1, 8, { up: 12, g: -6 });
    }
    const gA0 = ctx.globalAlpha;
    if (e.vis != null && e.vis < 1) ctx.globalAlpha = gA0 * Math.max(0, e.vis);
    const impact = FX.impact && FX.impact.uid === e.uid;
    if (pose?.alpha != null) alpha(pose.alpha, () => blit(c, bx, by, w, h, sink));
    else if (!e.enter && age < 0.3 && !e.object) alpha(Math.min(1, age / 0.15), () => blit(c, bx, by, w, h, sink));
    else blit(c, bx, by, w, h, sink);
    if (impact || pose?.white) blit(tintOf(rows, '#fff', { flip }), bx, by, w, h, sink);
    else if (hit) alpha(0.85, () => blit(tintOf(rows, '#fff', { flip }), bx, by, w, h, sink));
    else if (tint) alpha(0.55, () => blit(tintOf(rows, tint, { flip }), bx, by, w, h, sink));
    if (frozen) alpha(0.5, () => blit(tintOf(rows, R.B[3], { flip }), bx, by, w, h, sink));
    if (e.st.burn > 0 && Math.random() < 0.25) spark(bx + Math.random() * w, by + h * 0.6, [R.O[3], R.O[2], R.G[3]], 1, 10, { up: 25, g: -10 });
    if (e.st.poison > 0 && Math.random() < 0.15) spark(bx + Math.random() * w, by + h * 0.5, [R.T[3], R.T[2]], 1, 6, { up: 15, g: -5 });
    ctx.globalAlpha = gA0;
    const top = Math.round(by), mid = Math.round(by + h / 2);
    view.pos[e.uid] = { x, y: feet, top, mid, w: c.width * sc, h: c.height * sc, alt, sc };
    if (pose) continue; // still entering: not tappable yet, no bars
    // tap region (generous)
    const rw = Math.max(32, c.width * sc + 10), rh = Math.max(32, c.height * sc + 12);
    if (!e.hidden && !e.untargetable) region(x - rw / 2, Math.min(top - 6, feet - alt - rh + 4), rw, Math.max(rh, feet - top + 10), { onDown: () => { tapEnemy(e.uid); C.beamDown(A.game, e.uid); }, onRelease: () => C.beamUp(A.game), enemy: e.uid });
    for (const f of ENEMY_DECOR) f(e, { ctx, x, feet, top, w, h, t, bar, windupBar, flip });
    // decorations
    if (e.st.bubble) ellipse(x, mid, w / 2 + 3, h / 2 + 3, R.B[3], 0.7);
    if (e.guarded) { ellipse(x, mid, w / 2 + 4, h / 2 + 4, R.B[3], 0.5 + 0.3 * Math.sin(t * 5)); icon('shield', x + w / 2 + 2, top + 10); }
    if (stunned) for (let i = 0; i < 3; i++) { const a = t * 6 + i * 2.1; rect(Math.round(x + Math.cos(a) * 7), Math.round(top - 3 + Math.sin(a) * 2), 1, 1, R.G[3]); }
    drawEnemyBars(e, x, top, feet, c.width * sc);
  }
  // allies (Royal Court rats)
  for (const a of G.allies) {
    let [x, y] = fieldPos(a.x, a.y);
    if (a.lunge > 0 && a.tx != null) { const [tx, ty] = fieldPos(a.tx, a.ty); const k = Math.sin((1 - a.lunge / 0.25) * Math.PI) * 0.35; x += (tx - x) * k; y += (ty - y) * k; }
    y += -Math.abs(Math.round(Math.sin(a.hop * 10) * 2));
    shadow(x, Math.round(fieldPos(a.x, a.y)[1]), 8);
    const ac = compile(ENEMY[a.sprite || 'rat'] || ENEMY.rat, { flip: a.x < 0.5 }), ak = EK();
    alpha(a.t < 1 ? (Math.floor(a.t * 10) % 2 ? 0.4 : 1) : 1, () => ctx.drawImage(ac, snap(x - ac.width * ak / 2), snap(y - ac.height * ak), ac.width * ak, ac.height * ak));
    if (!a.sprite) icon('crown', x - 6, y - 12, { outline: false });
  }
  // target marker + frenzy pips under the target
  const p = G.p;
  const tgt = view.pos[p.target] && G.enemies.find(e => e.uid === p.target && !e.dead && !e.object);
  if (tgt) {
    const q = view.pos[tgt.uid];
    const bw = Math.max(10, Math.round(q.w * 0.4)) + 3;
    const b = Math.floor(t * 4) % 2;
    for (const sx of [-1, 1]) {
      const cx = q.x + sx * (bw + b);
      rect(cx - (sx < 0 ? 0 : 2), q.y + 2, 3, 1, WHITE);
      rect(cx, q.y, 1, 3, WHITE);
    }
  }
  const fz = G.enemies.find(e => e.uid === p.frenzyTarget && !e.dead && !e.object);
  if (fz && view.pos[fz.uid] && (p.frenzy > 0 || p.frenzyT > 0)) {
    const q = view.pos[fz.uid];
    for (let i = 0; i < 5; i++) {
      const x = q.x - 12 + i * 5, yy = q.y + 4;
      rect(x, yy, 4, 3, INK);
      const on = p.frenzyT > 0 ? (Math.floor(t * 10 + i) % 2 ? R.O[3] : R.O[2]) : i < Math.floor(p.frenzy) ? R.O[2] : i < p.frenzy ? R.O[1] : R.O[0];
      rect(x + 1, yy + 1, 2, 1, on);
    }
  }
}

function drawEnemyBars(e, x, top, feet, sw) {
  const { ctx } = A;
  if (e.def.noBars || e.hideBars) return;
  if (e.boss || e.mini) {
    if (e.state === 'windup') windupBar(e, x, top - 8, 30);
    statusIcons(e, x, top - 4);
    return;
  }
  if (e.id === 'tombstone') {
    const k = e.fuse / e.def.fuse;
    bar(x, top - 6, 16, k, R.R[2], R.R[3]);
    for (let i = 0; i < e.def.taps; i++) rect(x - 7 + i * 5, top - 11, 3, 3, i < e.hp ? WHITE : R.S[1]);
    if (k < 0.4 && Math.floor(A.t * 8) % 2) text('!', x, top - 21, R.R[3], { align: 'center' });
    return;
  }
  if (e.id === 'chest') {
    const b = Math.abs(Math.round(Math.sin(A.t * 6) * 2));
    text('TAP!', x, top - 12 - b, R.G[3], { align: 'center' });
    for (let i = 0; i < e.def.taps; i++) rect(x - 7 + i * 5, top - 3, 3, 2, i < e.hp ? R.G[3] : R.S[1]);
    return;
  }
  if (e.id === 'goldgoblin') {
    bar(x, top - 6, 22, e.flee / e.def.flee, R.G[2], R.G[3]);
    if (Math.floor(A.t * 4) % 2) text('TAP TAP!', x, top - 16, R.G[3], { align: 'center' });
    if (Math.random() < 0.3) spark(x + (Math.random() - 0.5) * sw, top + 4, [R.G[3], WHITE], 1, 8, { g: 0 });
    return;
  }
  const bw = e.elite ? 28 : sw > 20 ? 22 : 16;
  bar(x, top - 6, bw, e.hp / e.hpMax);
  if (e.elite) text(e.mirror ? 'YOUR REFLECTION' : AFFIXES[e.affix]?.name.toUpperCase() || 'ELITE', x, top - 15, AFFIX_COL[e.affix] || R.G[3], { align: 'center' });
  if (e.state === 'windup') windupBar(e, x, top - (e.elite ? 20 : 11), bw + 2);
  statusIcons(e, x - bw / 2 - 4, top - 6);
}

export function windupBar(e, x, y, w) {
  const k = 1 - e.wind / e.windMax;
  const col = e.kind.unblockable ? R.V[3] : e.kind.heavy ? R.R[3] : R.O[2];
  rect(x - w / 2, y, w, 3, INK);
  rect(x - w / 2 + 1, y + 1, Math.round((w - 2) * k), 1, col);
  const late = e.wind < 0.25;
  const s = e.kind.heavy || e.kind.unblockable ? '!!' : '!';
  text(s, x, y - 9 - (late ? 1 : 0), late && Math.floor(A.t * 16) % 2 ? WHITE : col === R.O[2] ? R.O[3] : col, { align: 'center' });
}

function statusIcons(e, x, y) {
  const s = e.st;
  const list = [];
  if (s.burn > 0) list.push(R.O[2]);
  if (s.poison > 0) list.push(R.T[2]);
  if (s.freeze > 0) list.push(R.B[3]);
  if (s.stun > 0) list.push(R.G[3]);
  if (s.weak > 0) list.push(R.V[3]);
  list.forEach((c, i) => { rect(x - 1, y + i * 4 - 1, 4, 4, INK); rect(x, y + i * 4, 2, 2, c); });
}

export function bar(x, y, w, f, color = UI.hp, hi = R.R[3]) {
  f = clamp(f, 0, 1);
  rect(x - w / 2 - 1, y - 1, w + 2, 5, INK);
  rect(x - w / 2, y, w, 3, UI.hpBack);
  rect(x - w / 2, y, Math.round(w * f), 3, color);
  rect(x - w / 2, y, Math.round(w * f), 1, hi);
}

function shadow(x, y, w) {
  const { ctx } = A;
  ctx.globalAlpha = 0.45; ctx.fillStyle = INK;
  for (let dy = -2; dy <= 2; dy++) { const hw = Math.round(w * Math.sqrt(1 - (dy / 2.6) ** 2)); ctx.fillRect(x - hw, y + dy, hw * 2, 1); }
  ctx.globalAlpha = 1;
}

function ellipse(cx, cy, rx, ry, c, a = 1) {
  const { ctx } = A;
  ctx.globalAlpha = a; ctx.fillStyle = c;
  const n = Math.round((rx + ry) * 2.5);
  for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2; ctx.fillRect(Math.round(cx + Math.cos(t) * rx), Math.round(cy + Math.sin(t) * ry), 1, 1); }
  ctx.globalAlpha = 1;
}

// Shield held, claws when hit.
function drawPlayerFx() {
  const { ctx, W, L, game: G } = A;
  const p = G.p;
  if (p.holding && G.run.phase === 'fight') {
    const parryLive = G.time - p.holdStart < 0.2;
    const col = parryLive ? R.G[3] : p.charges > 0 ? R.B[3] : R.R[3];
    ctx.globalAlpha = 0.5;
    for (let x = 0; x < W; x++) {
      const d = Math.abs(x - W / 2) / (W / 2);
      const yy = Math.round(L.PANEL - 3 - (1 - d * d) * 10);
      ctx.fillStyle = col; ctx.fillRect(x, yy, 1, 1);
      ctx.fillStyle = R.B[1]; ctx.fillRect(x, yy + 1, 1, L.PANEL - yy - 1);
    }
    ctx.globalAlpha = 1;
  }
  if (FX.claws) {
    const k = FX.claws.t / 0.25;
    ctx.fillStyle = R.R[3];
    for (let i = 0; i < 3; i++) {
      const x0 = FX.claws.x - 14 + i * 9;
      for (let j = 0; j < 26 * Math.min(1, k * 3); j++) ctx.fillRect(Math.round(x0 + j * 0.6), L.PANEL - 40 + j, 2, 1);
    }
  }
}

function drawBossBar() {
  const { W, L, game: G } = A;
  const b = G.enemies.find(e => (e.boss || e.mini) && !e.dead);
  if (!b || G.run.phase !== 'fight') return;
  const y = L.FIELD + 3, x = 8, w = W - 16;
  text(b.def.name.toUpperCase(), W / 2, y, b.boss ? R.R[3] : R.O[3], { align: 'center' });
  const by = y + 9;
  rect(x - 1, by - 1, w + 2, 6, INK);
  rect(x, by, w, 4, UI.hpBack);
  rect(x, by, Math.round(w * b.hp / b.hpMax), 4, b.guarded ? R.B[2] : UI.hp);
  rect(x, by, Math.round(w * b.hp / b.hpMax), 1, b.guarded ? R.B[3] : R.R[3]);
  for (const ph of b.def.phases || []) rect(x + Math.round(w * ph.at), by - 1, 1, 6, WHITE);
  if (b.guarded) text(b.def.guard?.text || 'GUARDED: KILL THE RATS', W / 2, by + 7, R.B[3], { align: 'center' });
  else if (b.tag) text(b.tag, W / 2, by + 7, b.tagCol || R.O[3], { align: 'center' });
}

// ---------------------------------------------------------------- phase overlays
function drawPhaseOverlay() {
  const { W, L, game: G, ctx } = A;
  const run = G.run;
  // room arrival is drawn by doors.js (banner + flavour); bosses get the dim → rumble → intro card
  if (run.phase === 'intro' && (run.type === 'boss' || run.type === 'mini')) drawBossIntro(run.phaseT);
  if (run.phase === 'fight') drawHints();
  if (run.phase === 'boon') drawBoons();
  PHASE_VIEWS[run.phase]?.();
  drawBoonFly();
  if (run.phase === 'dead' || run.phase === 'victory') drawEndPanel(run.phase === 'victory');
}

function drawBossIntro(phaseT) {
  const { W, L, ctx, game: G } = A;
  const id = G.run.type === 'boss' ? G.biome.boss : G.biome.mini;
  const def = ENEMIES[id];
  const el = RUN.bossIntroTime - phaseT, DIM = 0.8;
  // dramatic entrance: the room dims and rumbles before the card slams in
  const dimA = Math.min(1, el / 0.4) * (phaseT < 0.35 ? phaseT / 0.35 : 1);
  alpha(0.6 * dimA, () => rect(0, 0, W, L.PANEL, INK));
  if (el < DIM) {
    if (Math.floor(el * 30) % 3 === 0) shake(1.5);
    if (!view.rumbleCue || view.rumbleCue !== G.run.room) { view.rumbleCue = G.run.room; A.sfx('rumble'); }
    if (Math.random() < 0.4) spark(Math.random() * W, L.FIELD + 2, [R.S[3], R.S[2]], 1, 10, { g: 200 });
    return;
  }
  const k = (el - DIM) / (RUN.bossIntroTime - DIM);
  const inK = ease.out(Math.min(1, k * 4)), outK = k > 0.85 ? (k - 0.85) / 0.15 : 0;
  const cy = Math.round(L.FLOOR - 4), bh = 56;
  alpha(1 - outK, () => {
    rect(0, cy - bh / 2, W, bh, INK);
    rect(0, cy - bh / 2, W, 1, R.R[2]); rect(0, cy + bh / 2 - 1, W, 1, R.R[2]);
    const c = compile(ENEMY[def.sprite]);
    const sx = Math.round(-60 + (40 - -60) * inK);
    ctx.drawImage(c, sx - c.width, cy + bh / 2 - 6 - c.height * 2, c.width * 2, c.height * 2);
    const tx = Math.round(W + 20 - (W + 20 - (sx + 6)) * inK);
    text(G.run.type === 'boss' ? 'BOSS' : 'MINI-BOSS', tx, cy - 24, R.S[3]);
    text(def.name.toUpperCase(), tx, cy - 15, G.run.type === 'boss' ? R.R[3] : R.O[3], { scale: def.name.length > 9 ? 1 : 2 });
    text(fitText(def.title || BOSS_TITLE[id] || '', W - tx - 3), tx, cy + 2, R.G[3]);
    textBox((def.tip || '').toUpperCase(), tx, cy + 11, W - tx - 3, 16, R.S[3], { lineH: 8, maxLines: 2 });
  });
}

// Boon cards: dealt face-down from a deck, flipped one by one, the picked card flies up to the HUD.
const cardCache = new Map();
function cardCanvas(key, w, h, paint) {
  let c = cardCache.get(key);
  if (!c) {
    if (cardCache.size > 40) cardCache.clear();
    c = document.createElement('canvas'); c.width = w; c.height = h;
    const saved = A.ctx; A.ctx = c.getContext('2d');
    try { paint(); } finally { A.ctx = saved; }
    cardCache.set(key, c);
  }
  return c;
}
function boonFace(id, w, h, owned) {
  return cardCanvas(`f-${id}-${w}-${owned}`, w, h, () => {
    const b = BOON_BY_ID[id], col = RARITY[BOON_RARITY[b.r].id];
    panel(0, 0, w, h, { fill: UI.panel, top: col });
    rect(1, 1, 2, h - 2, col);
    rect(6, 6, 20, 20, INK); rect(7, 7, 18, 18, UI.panelHi);
    icon(b.icon, 16, 21);
    // name in rarity colour, stack count, effect: no rarity word (the colour says it)
    const stack = owned ? `X${owned + 1}` : '';
    text(fitText(b.name.toUpperCase(), w - 40 - (stack ? textWidth(stack) + 4 : 0)), 31, 7, col);
    if (stack) text(stack, w - 6, 7, R.G[3], { align: 'right', outline: false });
    textBox(b.desc.toUpperCase(), 31, 19, w - 36, 17, WHITE, { maxLines: 2 });
  });
}
function cardBack(w, h) {
  return cardCanvas(`back-${w}-${h}`, w, h, () => {
    panel(0, 0, w, h, { fill: R.V[0], top: R.V[2] });
    for (let y = 3; y < h - 2; y++) for (let x = 3; x < w - 3; x++) if ((x + y) % 6 === 0 || (x - y + 600) % 6 === 0) rect(x, y, 1, 1, R.V[1]);
    rect(w / 2 - 8, h / 2 - 8, 16, 16, INK); rect(w / 2 - 7, h / 2 - 7, 14, 14, R.V[1]);
    icon('question', w / 2, h / 2 + 4, { outline: false });
  });
}

function drawBoons() {
  const { W, L, game: G, ctx } = A;
  const run = G.run;
  if (!view.boonT || view.boonKey !== run.offers.join()) { view.boonT = A.t; view.boonKey = run.offers.join(); view.boonCues = new Set(); }
  const t = A.t - view.boonT;
  alpha(0.7 * clamp(t / 0.25, 0, 1), () => rect(0, 0, W, L.PANEL, INK));
  const title = { shrine: 'SHRINE', mini: 'REWARD', boss: 'REWARD', rift: 'BLESSING', fountain: 'FOUNTAIN', altar: 'CURSED ALTAR' }[run.offerReason] || 'BOONS';
  alpha(clamp(t / 0.3, 0, 1), () => text(title, W / 2, L.FIELD + 10, R.G[3], { align: 'center' }));
  const ch = 46, gap = 6, x = 6, w = W - 12;
  const y0 = Math.round(L.FIELD + 28 + Math.max(0, (L.PANEL - L.FIELD - 34 - 3 * (ch + gap)) / 2));
  const cue = n => (view.boonCues.has(n) ? false : (view.boonCues.add(n), true));
  view.boonRects = [];
  run.offers.forEach((id, i) => {
    const y = y0 + i * (ch + gap);
    const dk = ease.out(clamp((t - i * 0.12) / 0.28, 0, 1));
    if (dk <= 0) return;
    if (cue('deal' + i)) A.sfx('deal');
    // deal: from the deck at the bottom centre to the slot
    const sx = W / 2 - w / 2, sy = L.PANEL - 10;
    const cx = Math.round(sx + (x - sx) * dk), cy = Math.round(sy + (y - sy) * dk);
    const fk = clamp((t - 0.5 - i * 0.12) / 0.18, 0, 1); // flip
    const face = fk >= 0.5, sxk = Math.abs(Math.cos(fk * Math.PI));
    if (fk > 0 && cue('flip' + i)) A.sfx('flip');
    const img = face ? boonFace(id, w, ch, run.boons[id] || 0) : cardBack(w, ch);
    const dw = Math.max(1, Math.round(w * (fk > 0 && fk < 1 ? sxk : 1)));
    const pressed = A.pressed && A.pressed.x === x && A.pressed.y === y;
    ctx.drawImage(img, Math.round(cx + (w - dw) / 2), cy + (pressed ? 1 : 0), dw, ch);
    if (fk >= 1 && t - 0.68 - i * 0.12 < 0.12) alpha(0.6, () => rect(cx + 1, cy + 1, w - 2, ch - 2, WHITE));
    if (pressed) alpha(0.25, () => rect(cx + 1, cy + 2, w - 2, ch - 2, WHITE));
    view.boonRects[i] = { x, y, w, h: ch };
    if (fk >= 1) region(x, y, w, ch, { onTap: () => { A.sfx('ui'); G.pickBoon(i); }, button: true });
  });
  // reroll the cards for 1 gem (not at the Cursed Altar)
  if (run.offerReason !== 'altar' && t > 0.9) {
    const by = Math.min(L.PANEL - 17, y0 + run.offers.length * (ch + gap) + 1), bw = 74;
    button(Math.round(W / 2 - bw / 2), by, bw, 14, `REROLL 1`, () => { if (G.rerollBoons()) { view.boonT = A.t - 0.2; view.boonKey = ''; A.sfx('deal'); } else A.sfx('deny'); },
      { variant: G.canRerollBoons() ? 'blue' : 'dim', iconName: 'gem' });
  }
}
function drawBoonFly() {
  const f = view.boonFly;
  if (!f) return;
  const { ctx, W, L } = A;
  const k = (A.t - f.t) / 0.5;
  if (k >= 1) { view.boonFly = null; return; }
  const e = ease.in(k), tx = W / 2, ty = L.HUD + 6;
  const s = 1 - 0.85 * e, w = Math.round(f.w * s), h = Math.round(f.h * s);
  const cx = f.x + f.w / 2 + (tx - f.x - f.w / 2) * e, cy = f.y + f.h / 2 + (ty - f.y - f.h / 2) * e;
  ctx.drawImage(boonFace(f.id, f.w, f.h, 0), Math.round(cx - w / 2), Math.round(cy - h / 2), w, h);
  spark(cx, cy, [R.G[3], WHITE], 2, 20, { g: 0 });
  if (k > 0.9 && !f.hit) { f.hit = true; flash(R.G[3], 0.25); A.sfx('snap'); }
}

// Death / biome clear: their own transitions, then the result panel slides up.
function drawEndPanel(win) {
  const { W, L, game: G, ctx } = A;
  const run = G.run;
  const t = A.t - view.deathT;
  if (!win) {
    // the world drains: red pulse, iris closes in, everything darkens
    const k = clamp(t / 0.9, 0, 1);
    alpha(0.25 * (1 - k), () => rect(0, 0, W, L.PANEL, R.R[1]));
    const iris = Math.round((1 - ease.out(k) * 0.55) * W * 0.9);
    ctx.fillStyle = INK;
    for (let y = 0; y < L.PANEL; y++) {
      const dy = (y - L.FLOOR) / 1.4, hw = Math.sqrt(Math.max(0, iris * iris / 4 - dy * dy));
      ctx.globalAlpha = 0.85 * k;
      ctx.fillRect(0, y, Math.max(0, Math.round(W / 2 - hw)), 1); ctx.fillRect(Math.round(W / 2 + hw), y, W, 1);
    }
    ctx.globalAlpha = 1;
    alpha(0.55 * k, () => rect(0, 0, W, L.PANEL, INK));
  } else {
    alpha(0.6 * clamp(t / 0.6, 0, 1), () => rect(0, 0, W, L.PANEL, INK));
    drawRays(ctx, { x: W / 2, y: L.FIELD + 26, t: Math.min(t, 1.5) + (t > 1.5 ? (t - 1.5) % 1 * 0 : 0), life: 1e9, c: R.G[3], n: 12, len: 110 }, 0.8);
    if (Math.random() < 0.5) FX.coins.length < 30 && spark(Math.random() * W, L.FIELD, [R.G[3], R.G[2], WHITE], 1, 10, { g: 60 });
  }
  // stamp
  const st = clamp((t - 0.55) / 0.12, 0, 1);
  if (st <= 0) return;
  if (st >= 1 && view.endCue !== view.deathT) { view.endCue = view.deathT; shake(3); A.sfx('stamp'); }
  const g = run.gained;
  const px = 8, pw = W - 16, py = L.FIELD + 14;
  const sc = st < 1 ? 4 - 2 * st : 2;
  const title = win ? 'BIOME CLEAR!' : run.mode === 'rift' ? 'RIFT FAILED' : 'YOU DIED';
  const tw = textWidth(title, Math.round(sc));
  text(title, Math.round(W / 2 - tw / 2), py + 6 - (sc - 2) * 4, win ? R.G[3] : R.R[3], { scale: Math.round(sc) });
  if (st < 1) return;
  // panel slides up
  const pk = ease.out(clamp((t - 0.85) / 0.35, 0, 1));
  if (pk <= 0) return;
  const off = Math.round((1 - pk) * (L.PANEL - py));
  alpha(pk, () => text(win ? (BIOMES[run.biome]?.name || '').toUpperCase() : run.mode === 'abyss' ? `ABYSS ${depthLabel(G, run.room).slice(1)}   BEST ${G.profile.modes?.abyss?.best || 0}` : run.mode === 'rift' ? `ROOM ${run.room} OF ${run.plan.length}` : `DEPTH ${depthLabel(G, run.room)}   BEST ${G.profile.best.biome}-${G.profile.best.room}`, W / 2, py + 24, win ? WHITE : R.S[3], { align: 'center' }));
  let y = py + 40 + off;
  // loot kept: icon + number (gold, XP, items, kills), then the best find
  const ph = (g.best ? 50 : 32) + (g.levels ? 11 : 0);
  panel(px, y, pw, ph, { fill: UI.panel, top: win ? R.G[2] : R.R[2] });
  const tick = v => Math.round(v * clamp((t - 1.1) / 0.6, 0, 1));
  const cw = Math.floor((pw - 8) / 2);
  const cell = (ic, label, val, col, i) => {
    const cx = px + 5 + (i % 2) * cw, cy = y + 6 + Math.floor(i / 2) * 11;
    if (ic) icon(ic, cx + 4, cy + 8, { outline: false }); else text(label, cx, cy, R.B[3], { outline: false });
    text(fitText(val, cw - 14), cx + 11 + (ic ? 0 : 2), cy, col, { outline: false });
  };
  cell('coin', '', '+' + fmt(tick(g.gold)), R.G[3], 0);
  cell(null, 'XP', '+' + fmt(tick(g.xp)), R.B[3], 1);
  cell('bag', '', '+' + tick(g.items), WHITE, 2);
  cell('skullSmall', '', String(tick(run.kills)), WHITE, 3);
  if (g.levels) text(`LEVEL +${g.levels}`, W / 2, y + 28, R.B[3], { align: 'center', outline: false });
  if (g.best) {
    const col = RARITY[RARITIES[g.best.r].id], by = y + (g.levels ? 11 : 0);
    rect(px + 5, by + 30, pw - 10, 1, UI.panelEdge);
    itemIcon(A.ctx, g.best, px + 13, by + 46);
    text(fitText(g.best.name.toUpperCase(), pw - 30), px + 24, by + 36, col, { outline: false });
  }
  y += ph + 8;
  if (win) {
    const setId = BIOMES[G.run.biome]?.set || 'ratking';
    const own = new Set(G.profile.items.filter(i => i.set === setId).map(i => i.slot)).size;
    const st2 = `${(SETS[setId]?.short || 'SET').toUpperCase()} ${own}/4`, sw2 = textWidth(st2) + 11;
    icon(SET_ICON[setId]?.helm || 'crown', Math.round(W / 2 - sw2 / 2) + 4, y + 8, { outline: false });
    text(st2, Math.round(W / 2 - sw2 / 2) + 11, y, R.V[3], { outline: false });
    const nb = BIOMES[G.run.biome + 1];
    if (nb || G.run.biome >= 8) text(fitText(nb ? `NEW: ${nb.name.toUpperCase()}` : 'ABYSS OPEN', W - 8), W / 2, y + 11, R.G[3], { align: 'center' });
    y += 24;
  }
  if (pk < 1) return;
  if (run.mode === 'rift' || run.mode === 'abyss') button(px, y, pw, 18, run.mode === 'abyss' ? `RETRY ABYSS ${G.profile.modes?.abyss?.checkpoint || 0}` : 'MAP', () => { if (run.mode === 'abyss') G.startRun(null, { mode: 'abyss', biome: 8, descend: true }); else { G.run = null; G.profile.run = null; A.setTab('map'); } }, { variant: 'red' });
  else button(px, y, pw, 18, win ? 'RUN AGAIN' : `RETRY ${G.profile.best.biome >= G.run.biome ? G.run.biome : 1}-1`, () => { G.startRun(null, { descend: true }); }, { variant: win ? 'gold' : 'red' });
  button(px, y + 22, pw, 16, 'GEAR', () => { A.setTab('gear'); }, { variant: 'dim' });
}

function drawTitle() {
  const { W, L, game: G, ctx } = A;
  alpha(0.45, () => rect(0, L.FIELD, W, L.PANEL - L.FIELD, INK));
  const y = L.FIELD + 26;
  const b = Math.round(Math.sin(A.t * 2) * 2);
  text('PUNKKI', W / 2, y + b, R.G[3], { align: 'center', scale: 3 });
  const kc = compile(ENEMY.ratking);
  ctx.drawImage(kc, Math.round(W / 2 - kc.width), L.FLOOR + 30 - kc.height * 2, kc.width * 2, kc.height * 2);
  shadow(W / 2, L.FLOOR + 30, 26);
  const best = G.profile.best.room;
  const sb = G.profile.startBiome && G.profile.startBiome <= G.profile.best.biome ? G.profile.startBiome : G.profile.best.biome;
  text(`${sb}. ${(BIOMES[sb]?.name || '').toUpperCase()}`, W / 2, L.PANEL - 46, WHITE, { align: 'center' });
  button(20, L.PANEL - 34, W - 40, 22, 'DESCEND', () => { G.startRun(null, { descend: true }); }, { variant: 'gold' });
}

// ---------------------------------------------------------------- input
export function tapEnemy(uid) {
  const G = A.game;
  if (C.tapEnemy(G, uid)) return true;
  return false;
}

// Taps on the battlefield that miss every enemy still hit something: the target, or the nearest enemy.
export function fieldTap(x, y) {
  const G = A.game;
  if (!G.run || G.run.phase !== 'fight') return;
  const foes = G.enemies.filter(e => !e.dead && view.pos[e.uid] && !C.entering(G, e) && !e.hidden && !e.untargetable);
  if (!foes.length) return;
  let best = foes.find(e => e.uid === G.p.target && !e.object), bd = 1e9;
  if (!best) for (const e of foes) { const q = view.pos[e.uid]; const d = Math.hypot(q.x - x, q.mid - y); if (d < bd) { bd = d; best = e; } }
  if (best) tapEnemy(best.uid);
}

// First-run hints: tap enemies, hold the shield when one winds up.
function drawHints() {
  const { W, L, game: G } = A;
  const st = G.profile.stats;
  const b = Math.abs(Math.round(Math.sin(A.t * 6) * 2));
  if (st.kills < 4) {
    const e = G.enemies.find(x => !x.dead && !x.object && view.pos[x.uid]);
    if (e) { const q = view.pos[e.uid]; text('TAP!', q.x, q.y + 6 + b, WHITE, { align: 'center' }); }
  }
  if (st.runs <= 2 && st.parries < 3 && G.enemies.some(e => !e.dead && e.state === 'windup' && !e.kind.unblockable) && !G.p.holding) {
    const sx = W - 4 - Math.round((W - 4 - (4 + 24 + 5 + 4 * 26 + 3)) / 2);
    text('HOLD SHIELD!', Math.min(sx, W - 34), L.PANEL - 12 - b, R.B[3], { align: 'center' });
  }
}

export function drawTitleTips() {
  const { W, L } = A;
  if (A.game.profile.stats.runs > 0) return; // first-time hint only
  const y = L.PANEL + Math.round((L.TABS - L.PANEL - 27) / 2) + 1;
  [['TAP ENEMIES', ' TO STRIKE'], ['HOLD SHIELD', ' TO BLOCK'], ['BLOCK LATE', ' TO PARRY!']].forEach(([a, b], i) => {
    const w = textWidth(a + b), x = Math.round(W / 2 - w / 2);
    text(a, x, y + i * 9, R.G[3], { outline: false });
    text(b, x + textWidth(a), y + i * 9, R.S[3], { outline: false });
  });
}
