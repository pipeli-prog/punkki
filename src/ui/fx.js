// Juice: particles, sprite shatter, damage numbers, shake, flashes, coins flying to the counter, item drops.
// Driven by sim events (onEvent). Pure presentation; never touches the sim.
import { RAMPS, INK, WHITE, RARITY } from '../gfx/palette.js';
import { compile, tintOf, drawSprite } from '../gfx/sprite.js';
import { drawText, textWidth as drawTextWidth } from '../gfx/font.js';
import { ENEMY, ICON, SET_ICON } from '../art/sprites.js';
import { SETS } from '../data/sets.js';
import { fmt } from '../data/balance.js';
import { RARITIES } from '../data/items.js';
import { A, fieldPos, rect, alpha, fitText } from './kit.js';
import { itemIcon } from './icons.js';

export const FX = {
  parts: [], texts: [], decals: [], coins: [], drops: [], slashes: [], arcs: [], rings: [], banners: [],
  shake: 0, sx: 0, sy: 0, flash: 0, flashColor: WHITE, hurt: 0, goldShown: 0, goldBump: 0, gemsShown: 0,
  gearBadge: 0, frenzyFlash: 0, levelT: 0, skillFx: [], boltT: 0,
  puffs: [], orbs: [], kb: {}, impact: null, slow: 0, slowScale: 1, stamp: null, levelUp: null, setPanel: null,
  rays: [], xpBump: 0, healSweep: 0, vacuum: 0,
};

// Slow motion (room-clearing kill, death): scales sim + particle time; real-time UI keeps running.
export function slowmo(t, scale) { FX.slow = Math.max(FX.slow, t); FX.slowScale = scale; }
export const timeScale = () => (FX.slow > 0 ? FX.slowScale : 1);
// Dust cloud puffs (n clouds around x,y)
export { rnd, pick };
export function puff(x, y, n = 3, c = RAMPS.S[2]) {
  for (let i = 0; i < n; i++)
    FX.puffs.push({ x: x + rnd(-1, 1) * (2 + n), y: y - rnd(0, 2), r: rnd(1, 2.5), vr: rnd(5, 12), vx: rnd(-16, 16), vy: rnd(-12, -3), life: rnd(0.3, 0.55), max: 0, c });
}
export function ring(x, y, c, life = 0.4, spd = 1) { FX.rings.push({ x, y, r: 2, life, max: life, c, spd }); }

const R = RAMPS;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];

// ---------- spawners ----------
export function spark(x, y, colors, n = 6, speed = 40, o = {}) {
  for (let i = 0; i < n; i++) {
    const a = o.angle != null ? o.angle + rnd(-o.spread ?? 0.6, o.spread ?? 0.6) : rnd(0, Math.PI * 2);
    const v = rnd(speed * 0.4, speed);
    FX.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.up || 0), g: o.g ?? 60, life: rnd(0.2, 0.45) * (o.life || 1), max: 0, c: pick(colors), s: o.size || 1, floor: o.floor });
  }
}

const pixCache = new Map();
function spritePixels(rows) {
  if (pixCache.has(rows)) return pixCache.get(rows);
  const c = compile(rows);
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  const out = [];
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    const i = (y * c.width + x) * 4;
    if (d[i + 3] > 0) out.push([x, y, `rgb(${d[i]},${d[i + 1]},${d[i + 2]})`]);
  }
  const r = { w: c.width, h: c.height, px: out };
  pixCache.set(rows, r);
  return r;
}

// Shatter a sprite into its pixels (death burst).
export function shatter(rows, cx, feet, power = 1, k = 1) {
  const sp = spritePixels(rows);
  const step = Math.max(1, Math.floor(sp.px.length / (140 * power)));
  for (let i = 0; i < sp.px.length; i += step) {
    const [x, y, c] = sp.px[i];
    const px = cx + (x - sp.w / 2) * k, py = feet + (y - sp.h) * k;
    const dx = px - cx, dy = py - (feet - sp.h * k / 2);
    const d = Math.hypot(dx, dy) || 1;
    const v = rnd(20, 70) * power;
    FX.parts.push({ x: px, y: py, vx: dx / d * v + rnd(-10, 10), vy: dy / d * v - rnd(20, 60), g: 160, life: rnd(0.45, 0.9), max: 0, c, s: Math.min(2, k), floor: feet + rnd(-2, 6), bounce: true });
  }
}

export function floatText(x, y, s, color, o = {}) {
  FX.texts.push({ x, y, s: String(s), c: color, life: o.life || 0.75, max: o.life || 0.75, scale: o.scale || 1, rise: o.rise ?? 16, pop: o.pop ?? 0.08, dx: o.dx || 0, outline: o.outline ?? INK });
}

export function banner(s, color, o = {}) {
  FX.banners.push({ s, c: color, life: o.life || 1.2, max: o.life || 1.2, y: o.y, scale: o.scale || 2, sub: o.sub, subc: o.subc });
}

export function shake(n) { if (A.settings.shake) FX.shake = Math.min(4, Math.max(FX.shake, n)); }
export function flash(c = WHITE, a = 0.5) { FX.flash = a; FX.flashColor = c; }

function coinsTo(x, y, n, small) {
  const k = small ? 1 : Math.min(8, 1 + Math.floor(Math.log2(n + 1)));
  for (let i = 0; i < k; i++)
    FX.coins.push({ x, y, vx: rnd(-40, 40), vy: rnd(-70, -30), t: 0, delay: i * 0.04, value: i === 0 ? n : 0, spin: Math.random() * 4 });
}

// Per-enemy death flavour on top of the pixel shatter.
// Per-sprite death flavour: content packs add theirs with registerDeath(sprite, p => …) (p = {x, y, mid, top}).
const DEATH = {};
function deathBurst(e, p) {
  (DEATH[e.sprite] || (() => {}))(p);
  if (e.elite) { ring(p.x, p.mid, R.V[2], 0.5, 1.6); ring(p.x, p.mid, R.R[3], 0.4); spark(p.x, p.mid, [R.V[3], R.R[3], WHITE], 20, 100); shake(3); flash(R.R[2], 0.25); }
}
export function registerDeath(sprite, fn) { DEATH[sprite] = fn; }
// XP orbs arc out and home in on the XP bar
function xpOrbs(x, y, n) {
  for (let i = 0; i < n; i++) FX.orbs.push({ x, y, vx: rnd(-50, 50), vy: rnd(-80, -30), t: 0, delay: 0.1 + i * 0.03 });
}

// ---------- event mapping ----------
// Extra event → FX handlers from content packs / screens: onFx('myevent', (ev, view) => { … }).
const FX_HANDLERS = {};
export function onFx(type, fn) { (FX_HANDLERS[type] ||= []).push(fn); }

export function onEvent(ev, view) {
  const G = A.game, L = A.L;
  for (const fn of FX_HANDLERS[ev.type] || []) fn(ev, view);
  const pos = uid => view.pos[uid];
  switch (ev.type) {
    case 'dmg': {
      const p = pos(ev.uid); if (!p) break;
      const cx = p.x + rnd(-5, 5), cy = p.top + 2;
      const n = fmt(Math.max(1, Math.round(ev.n)));
      if (ev.kind === 'hit' || ev.kind === 'skill' || ev.kind === 'reflect') FX.kb[ev.uid] = { t: A.t, dir: p.x < A.W / 2 ? -1 : 1, k: ev.crit ? 4 : 2 };
      if (ev.crit) FX.impact = { uid: ev.uid, t: ev.big ? 0.07 : 0.045, x: p.x, y: p.mid, r: Math.max(p.w, p.h) };
      if (ev.kind === 'jab') { floatText(cx, cy + 4, n, R.S[3], { life: 0.45, rise: 9, pop: 0 }); spark(p.x + rnd(-4, 4), p.mid, [WHITE, R.W[2]], 2, 30); }
      else if (ev.kind === 'burn') floatText(cx, cy, n, R.O[2], { life: 0.6, rise: 10, pop: 0 });
      else if (ev.kind === 'poison') floatText(cx, cy, n, R.T[2], { life: 0.6, rise: 10, pop: 0 });
      else if (ev.kind === 'minion') floatText(cx, cy, n, R.F[3], { life: 0.5, rise: 10, pop: 0 });
      else if (ev.crit) {
        floatText(cx + 6, cy - 12, n + '!', R.G[3], { scale: ev.big ? 2 : 1, life: ev.big ? 1.1 : 0.9, pop: 0.12, rise: 20 });
        floatText(cx + 6, cy + (ev.big ? 3 : -3), 'CRIT', R.G[2], { life: ev.big ? 1.1 : 0.9, rise: 20, pop: 0 });
        spark(p.x, p.mid, [WHITE, R.G[3], R.G[2]], ev.big ? 18 : 10, ev.big ? 90 : 60);
        if (ev.big) { shake(3); flash(WHITE, 0.25); A.sfx('bigcrit'); } else A.sfx('crit');
      } else {
        floatText(cx, cy, n, ev.kind === 'skill' ? R.B[3] : ev.kind === 'chain' ? R.G[3] : ev.kind === 'reflect' ? R.B[3] : WHITE, { life: 0.7 });
        spark(p.x, p.mid, [WHITE, R.W[2], R.G[3]], 5, 45);
      }
      if (ev.guarded && A.t - (FX.guardT || 0) > 1.2) { FX.guardT = A.t; floatText(p.x, p.top - 4, 'GUARDED', R.B[3], { life: 0.6, rise: 6, pop: 0 }); }
      if (ev.kind === 'hit' && !ev.crit) A.sfx('hit');
      else if (ev.kind === 'jab') A.sfx('jab');
      break;
    }
    case 'swing': {
      const p = pos(ev.uid); if (!p) break;
      FX.slashes.push({ x: p.x, y: p.mid, r: Math.max(8, p.w * 0.55), a: rnd(-0.6, 0.6), life: 0.14, max: 0.14, c: G.p.frenzyT > 0 ? R.O[3] : WHITE });
      break;
    }
    case 'kill': {
      const e = ev.e, p = pos(ev.uid) || { x: fieldPos(e.x, e.y)[0], y: fieldPos(e.x, e.y)[1], mid: fieldPos(e.x, e.y)[1] - 8, alt: 0 };
      const rows = ENEMY[e.sprite] || ENEMY.rat;
      if (ev.crack) { shatter(rows, p.x, p.y, 0.6, p.sc || 1); floatText(p.x, p.y - 22, 'CRACK!', R.R[3], { life: 0.8 }); A.sfx('crack'); break; }
      if (e.id === 'chest') break;
      shatter(rows, p.x, p.y - (p.alt || 0), e.boss ? 2.2 : e.mini ? 1.6 : e.elite ? 1.4 : 1, p.sc || A.ek || 1);
      spark(p.x, p.mid, [WHITE, R.G[3]], ev.poof ? 6 : 10, 70);
      deathBurst(e, p);
      if (!e.noReward && !e.object && !ev.poof) xpOrbs(p.x, p.mid, e.boss ? 12 : e.mini ? 8 : e.elite ? 5 : 2);
      if (e.boss || e.mini) { flash(WHITE, 0.8); shake(4); FX.rings.push({ x: p.x, y: p.mid, r: 0, life: 0.6, max: 0.6, c: R.G[3] }); A.sfx('bosskill'); }
      else if (!ev.object) A.sfx('kill');
      else A.sfx('break');
      break;
    }
    case 'flee': { const p = pos(ev.uid); if (p) { spark(p.x, p.mid, [R.G[3], R.G[2], WHITE], 14, 60); floatText(p.x, p.top - 4, 'ESCAPED!', R.G[3], { life: 1 }); } break; }
    case 'tapobj': {
      const p = pos(ev.uid); if (!p) break;
      spark(p.x + rnd(-4, 4), p.mid, [WHITE, R.G[3]], 4, 40);
      A.sfx(G.enemies.find(e => e.uid === ev.uid)?.id === 'goldgoblin' ? 'coin' : 'tap');
      break;
    }
    case 'chest': {
      const p = pos(ev.uid);
      const fresh = FX.drops.filter(d => d.t < 0.1), top = Math.max(0, ...fresh.map(d => d.item.r));
      const jackpot = top >= 3, col = RARITY[RARITIES[top].id];
      if (p) {
        spark(p.x, p.top, [R.G[3], R.G[2], WHITE, R.O[3]], jackpot ? 50 : 26, jackpot ? 120 : 90, { up: 40 });
        FX.rays.push({ x: p.x, y: p.top + 4, t: 0, life: jackpot ? 2 : 1.2, c: jackpot ? col : R.G[3], n: jackpot ? 14 : 9, len: jackpot ? 120 : 70 });
        ring(p.x, p.mid, R.G[3], 0.5);
        if (top >= 1) ring(p.x, p.mid, col, 0.7, 1.4);
      }
      flash(jackpot ? col : R.G[3], jackpot ? 0.5 : 0.3);
      if (jackpot) { banner('JACKPOT!', col, { life: 1.6, y: L.FIELD + 30 }); shake(3); A.sfx('epic'); }
      A.sfx('chest');
      break;
    }
    case 'gold': {
      let x = A.W / 2, y = L.FLOOR + 30;
      if (ev.x != null) { [x, y] = fieldPos(ev.x, ev.y); y -= ev.flying ? 34 : 8; }
      coinsTo(x, y, ev.n, ev.small);
      break;
    }
    case 'item': {
      let x = A.W / 2, y = L.FLOOR + 40;
      if (ev.x != null) { [x, y] = fieldPos(ev.x, ev.y); y -= 4; }
      FX.drops.push({ item: ev.item, x: x + rnd(-12, 12), y, vy: -80, t: 0, gy: y + rnd(0, 6) });
      FX.gearBadge = 1;
      if (ev.item.set) FX.setPanel = { t: 0, set: ev.item.set, slot: ev.item.slot, x, y, owned: new Set(G.profile.items.filter(i => i.set === ev.item.set).map(i => i.slot)) };
      A.sfx(ev.item.r >= 3 ? 'epic' : 'drop');
      break;
    }
    case 'phit': {
      if (ev.immune) { floatText(A.W / 2, L.PANEL - 16, 'IMMUNE', R.O[3]); break; }
      if (ev.dot) { floatText(A.W / 2 + rnd(-20, 20), L.HPROW - 4, '-' + fmt(Math.max(1, Math.round(ev.n))), R.T[3], { life: 0.6, rise: 8 }); break; }
      FX.hurt = 1; shake(ev.heavy ? 4 : 2);
      floatText(A.W / 2 + rnd(-24, 24), L.HPROW - 6, '-' + fmt(Math.max(1, Math.round(ev.n))), R.R[3], { scale: ev.heavy ? 2 : 1, life: 0.9, rise: 12 });
      FX.claws = { t: 0, x: A.W / 2 + rnd(-30, 30) };
      A.sfx('hurt');
      break;
    }
    case 'block': {
      spark(A.W / 2, L.PANEL - 6, [R.B[3], WHITE, R.B[2]], 14, 70, { angle: -Math.PI / 2, spread: 1.2 });
      floatText(A.W / 2, L.PANEL - 22, ev.broken ? 'BREAK!' : 'BLOCK', ev.broken ? R.R[3] : R.B[3], { life: 0.6 });
      shake(ev.broken ? 3 : 1); A.sfx(ev.broken ? 'break' : 'block');
      FX.shieldPulse = 1;
      break;
    }
    case 'parry': {
      const p = pos(ev.uid);
      flash(WHITE, 0.6); shake(3);
      banner('PARRY!', R.G[3], { life: 0.8, y: L.FLOOR - 6 });
      if (p) { spark(p.x, p.mid, [WHITE, R.G[3], R.B[3]], 22, 100); FX.rings.push({ x: p.x, y: p.mid, r: 0, life: 0.35, max: 0.35, c: WHITE }); }
      A.sfx('parry');
      FX.shieldPulse = 1;
      break;
    }
    case 'dodge': floatText(A.W / 2, L.PANEL - 20, 'DODGE', R.M[3], { life: 0.6 }); A.sfx('dodge'); break;
    case 'absorb': floatText(A.W / 2, L.PANEL - 20, 'ABSORBED', R.B[3], { life: 0.6 }); spark(A.W / 2, L.PANEL - 8, [R.B[3], WHITE], 10, 50); A.sfx('block'); break;
    case 'heal': floatText(A.W / 2 + rnd(-20, 20), L.HPROW - 6, '+' + fmt(Math.round(ev.n)), R.M[3], { life: 0.9 }); spark(A.W / 2, L.HPROW, [R.M[3], R.M[2]], 6, 30, { up: 30 }); break;
    case 'frenzy': {
      FX.frenzyFlash = 1; banner('FRENZY!', R.O[3], { life: 0.9, y: L.FLOOR - 6 }); flash(R.O[2], 0.25); shake(2); A.sfx('frenzy');
      break;
    }
    case 'level': {
      // fanfare: light pillar, banner, then the stats tick up from their old values
      FX.levelT = 1.6; flash(R.G[3], 0.35);
      FX.levelUp = { t: 0, ...ev };
      banner('LEVEL UP!', R.G[3], { life: 1.8, y: L.FIELD + 30 });
      for (let i = 0; i < 40; i++) FX.parts.push({ x: rnd(10, A.W - 10), y: L.HPROW, vx: rnd(-20, 20), vy: rnd(-140, -60), g: 80, life: rnd(0.6, 1.2), max: 0, c: pick([R.G[3], R.G[2], WHITE]), s: 1 });
      A.sfx('level'); A.sfx('pillar');
      break;
    }
    case 'windup': {
      const p = pos(ev.uid);
      if (p && ev.kind.name) {
        floatText(p.x, p.top - 20, ev.kind.name, ev.kind.unblockable ? R.V[3] : R.R[3], { life: ev.kind.windup, rise: 0, pop: 0.1 });
        A.sfx('warn');
      }
      break;
    }
    case 'attack': {
      A.sfx(ev.kind.heavy || ev.kind.unblockable ? 'heavy' : 'whoosh');
      if (ev.kind.unblockable) for (let i = 0; i < 70; i++) FX.parts.push({ x: rnd(0, A.W), y: L.PANEL - rnd(0, 30), vx: rnd(-15, 15), vy: rnd(-30, -5), g: 0, life: rnd(0.6, 1.3), max: 0, c: pick([R.V[2], R.V[3], R.T[2], R.T[1]]), s: 2 });
      else if (ev.kind.heavy) { const p = pos(ev.uid); FX.rings.push({ x: p ? p.x : A.W / 2, y: L.PANEL - 8, r: 6, life: 0.4, max: 0.4, c: R.R[3] }); spark(A.W / 2, L.PANEL - 6, [R.R[3], R.O[3], WHITE], 16, 80, { angle: -Math.PI / 2, spread: 1.3 }); }
      break;
    }
    case 'interrupt': { const p = pos(ev.uid); if (p) floatText(p.x, p.top - 8, ev.name ? 'INTERRUPTED!' : 'STUN', R.G[3], { life: 0.8 }); break; }
    case 'phase': {
      banner(ev.name, R.R[3], { life: 1.4, y: L.FIELD + 34, sub: 'PHASE ' + (ev.n + 1), subc: R.S[3] });
      shake(4); flash(R.R[2], 0.3); A.sfx('phase');
      break;
    }
    case 'summon': { const p = pos(ev.uid); if (p) spark(p.x, p.mid, [R.S[3], R.S[2], WHITE], 10, 50); A.sfx(ev.tomb ? 'dig' : 'squeak'); break; }
    case 'spawn': {
      const e = ev.e;
      if (e.minion || e.id === 'tombstone' || e.id === 'rat_minion' || e.id === 'slimelet') {
        const [x, y] = fieldPos(e.x, e.y);
        spark(x, y - 4, [R.S[3], R.F[2], R.S[2]], 10, 40, { up: 20 });
      }
      break;
    }
    case 'guard': { const p = pos(ev.uid); if (p) floatText(p.x, p.top - 8, 'GUARDED!', R.B[3], { life: 0.9 }); break; }
    case 'unguard': { const p = pos(ev.uid); if (p) { floatText(p.x, p.top - 8, 'EXPOSED!', R.G[3], { life: 0.9 }); spark(p.x, p.mid, [R.B[3], WHITE], 12, 60); } A.sfx('break'); break; }
    case 'pop': { const p = pos(ev.uid); if (p) { FX.rings.push({ x: p.x, y: p.mid, r: 4, life: 0.25, max: 0.25, c: R.B[3] }); spark(p.x, p.mid, [R.B[3], WHITE], 8, 50); } A.sfx('pop'); break; }
    case 'arc': { const a = pos(ev.from), b = pos(ev.to); if (a && b) FX.arcs.push({ x0: a.x, y0: a.mid, x1: b.x, y1: b.mid, life: 0.18, c: R.G[3] }); A.sfx('zap'); break; }
    case 'execute': { const p = pos(ev.uid); if (p) floatText(p.x, p.top - 10, 'EXECUTE', R.R[3], { life: 0.8 }); break; }
    case 'echo': { const p = pos(ev.uid); if (p) floatText(p.x + 10, p.top - 4, 'ECHO', R.B[3], { life: 0.5, rise: 8 }); break; }
    case 'revive': { flash(R.G[3], 0.7); banner(ev.text, R.G[3], { life: 1.4, y: L.FLOOR - 6, scale: 1 }); A.sfx('level'); break; }
    case 'skill': skillFx(ev, view); break;
    case 'charge': A.sfx('charge'); break;
    case 'clear': {
      const fightish = ['fight', 'elite', 'mini', 'boss'].includes(ev.rtype);
      if (fightish) slowmo(0.55, 0.25);
      FX.stamp = { t: 0, s: ev.rtype === 'boss' ? 'VICTORY!' : ev.rtype === 'mini' ? 'BOSS DOWN!' : ev.rtype === 'treasure' ? 'LOOTED!' : 'CLEARED', c: ev.rtype === 'boss' || ev.rtype === 'mini' ? R.G[3] : R.M[3], hit: false };
      FX.vacuum = 0.55; FX.healSweep = 1;
      A.sfx('clear');
      break;
    }
    case 'wave': banner(`WAVE ${ev.n}/${ev.of}`, WHITE, { life: 0.9, y: L.FIELD + 20, scale: 1 }); A.sfx('whooshin'); break;
    case 'boon': flash(R.G[3], 0.3); A.sfx('boon'); break;
    case 'setcomplete': flash(R.V[3], 0.5); banner('SET COMPLETE!', R.V[3], { life: 1.6, y: L.FIELD + 40 }); A.sfx('level'); break;
    case 'salvage': A.sfx('salvage'); break;
  }
}

function skillFx(ev, view) {
  const G = A.game, L = A.L;
  const foes = G.enemies.filter(e => !e.dead && !e.object).map(e => view.pos[e.uid]).filter(Boolean);
  switch (ev.id) {
    case 'mend': for (let i = 0; i < 24; i++) FX.parts.push({ x: rnd(20, A.W - 20), y: L.HPROW + rnd(-4, 4), vx: 0, vy: rnd(-60, -30), g: 0, life: rnd(0.5, 0.9), max: 0, c: pick([R.M[3], R.M[2], WHITE]), s: 1, plus: true }); A.sfx('heal'); break;
    case 'zap': flash(R.G[3], 0.4); shake(2); for (const p of foes) FX.arcs.push({ x0: p.x + rnd(-10, 10), y0: L.FIELD, x1: p.x, y1: p.mid, life: 0.25, c: R.G[3], thick: true }); A.sfx('zap'); break;
    case 'smash': { const p = view.pos[ev.uid]; if (p) { FX.rings.push({ x: p.x, y: p.mid, r: 2, life: 0.4, max: 0.4, c: R.G[3] }); spark(p.x, p.mid, [WHITE, R.G[3], R.O[3]], 24, 110); } shake(4); flash(WHITE, 0.3); A.sfx('smash'); break; }
    case 'barrier': FX.rings.push({ x: A.W / 2, y: L.PANEL - 4, r: 10, life: 0.5, max: 0.5, c: R.B[3] }); spark(A.W / 2, L.PANEL - 6, [R.B[3], WHITE], 16, 60, { angle: -Math.PI / 2, spread: 1.4 }); A.sfx('barrier'); break;
    case 'ignite': for (const p of foes) spark(p.x, p.mid, [R.O[3], R.O[2], R.G[3]], 14, 50, { up: 40, g: -20 }); flash(R.O[2], 0.25); A.sfx('ignite'); break;
    case 'freeze': for (const p of foes) spark(p.x, p.mid, [R.B[3], WHITE, R.B[2]], 14, 50); flash(R.B[3], 0.35); A.sfx('freeze'); break;
  }
}

// ---------- update + draw ----------
export function updateFx(dt, real = dt) {
  const L = A.L;
  FX.slow = Math.max(0, FX.slow - real);
  if (FX.impact) { FX.impact.t -= real; if (FX.impact.t <= 0) FX.impact = null; }
  for (const p of FX.puffs) { p.max += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.92; p.vy *= 0.92; p.r += p.vr * dt; }
  FX.puffs = FX.puffs.filter(p => p.max < p.life);
  for (const d of FX.decals) d.life -= dt;
  FX.decals = FX.decals.filter(d => d.life > 0);
  for (const r of FX.rays) r.t += dt;
  FX.rays = FX.rays.filter(r => r.t < r.life);
  if (FX.stamp) { FX.stamp.t += real; if (FX.stamp.t > 1.7) FX.stamp = null; }
  if (FX.levelUp) { FX.levelUp.t += real; if (FX.levelUp.t > 2.2) FX.levelUp = null; }
  if (FX.setPanel && !(FX.levelUp && FX.setPanel.t === 0)) { FX.setPanel.t += real; if (FX.setPanel.t > 2.6) FX.setPanel = null; } // waits for a level-up to finish (same spot)
  FX.healSweep = Math.max(0, FX.healSweep - real * 1.5);
  FX.xpBump = Math.max(0, FX.xpBump - real * 5);
  if (FX.vacuum > 0) {
    FX.vacuum -= real;
    if (FX.vacuum <= 0) { for (const c of FX.coins) { c.delay = 0; c.t = Math.max(c.t, 0.35); c.fast = true; } for (const d of FX.drops) d.t = Math.max(d.t, 0.9); for (const o of FX.orbs) { o.delay = 0; o.t = Math.max(o.t, 0.3); } }
  }
  const [xx, xy] = A.xpPos || [A.W / 2, L.HPROW + 8];
  for (const o of FX.orbs) {
    o.t += dt;
    if (o.t < o.delay) continue;
    const tt = o.t - o.delay;
    if (tt < 0.3) { o.vy += 200 * dt; o.x += o.vx * dt; o.y += o.vy * dt; }
    else { const k = Math.min(1, (tt - 0.3) * 6); o.x += (xx - o.x) * k; o.y += (xy - o.y) * k; if (Math.hypot(xx - o.x, xy - o.y) < 3) { o.done = true; FX.xpBump = 1; } }
  }
  FX.orbs = FX.orbs.filter(o => !o.done);
  FX.shake = Math.max(0, FX.shake - dt * 14);
  FX.sx = FX.shake > 0.3 ? Math.round(rnd(-FX.shake, FX.shake)) : 0;
  FX.sy = FX.shake > 0.3 ? Math.round(rnd(-FX.shake, FX.shake)) : 0;
  FX.flash = Math.max(0, FX.flash - dt * 3);
  FX.hurt = Math.max(0, FX.hurt - dt * 2.5);
  FX.frenzyFlash = Math.max(0, FX.frenzyFlash - dt * 2);
  FX.goldBump = Math.max(0, FX.goldBump - dt * 5);
  FX.shieldPulse = Math.max(0, (FX.shieldPulse || 0) - dt * 4);
  FX.levelT = Math.max(0, FX.levelT - dt);
  if (FX.claws) { FX.claws.t += dt; if (FX.claws.t > 0.25) FX.claws = null; }
  for (const p of FX.parts) {
    p.max += dt; p.vy += p.g * dt; p.x += p.vx * dt + (p.sway ? Math.sin(p.max * 9) * p.sway * dt * 10 : 0); p.y += p.vy * dt;
    if (p.bounce && p.y > p.floor && p.vy > 0) { p.y = p.floor; p.vy *= -0.35; p.vx *= 0.6; }
  }
  FX.parts = FX.parts.filter(p => p.max < p.life);
  if (FX.parts.length > 900) FX.parts.splice(0, FX.parts.length - 900);
  for (const t of FX.texts) t.life -= dt;
  FX.texts = FX.texts.filter(t => t.life > 0);
  for (const b of FX.banners) b.life -= dt;
  FX.banners = FX.banners.filter(b => b.life > 0);
  for (const s of FX.slashes) s.life -= dt;
  FX.slashes = FX.slashes.filter(s => s.life > 0);
  for (const a of FX.arcs) a.life -= dt;
  FX.arcs = FX.arcs.filter(a => a.life > 0);
  for (const r of FX.rings) { r.life -= dt; r.r += dt * 90 * (r.spd || 1); }
  FX.rings = FX.rings.filter(r => r.life > 0);
  // coins: pop, then home in on the gold counter
  const [gx, gy] = A.goldPos || [A.W - 40, L.HUD + 6];
  for (const c of FX.coins) {
    c.t += dt;
    if (c.t < c.delay) continue;
    const tt = c.t - c.delay;
    if (tt < 0.35) { c.vy += 220 * dt; c.x += c.vx * dt; c.y += c.vy * dt; }
    else {
      const k = Math.min(1, (tt - 0.35) * (c.fast ? 12 : 5.5));
      c.x += (gx - c.x) * k; c.y += (gy - c.y) * k;
      if (Math.hypot(gx - c.x, gy - c.y) < 3) { c.done = true; FX.goldBump = 1; A.sfx('coin'); }
    }
  }
  FX.coins = FX.coins.filter(c => !c.done);
  // item drops: pop + beam, then fly to the Gear tab
  const tg = A.gearTabPos || [A.W * 0.3, A.H - 20];
  for (const d of FX.drops) {
    d.t += dt;
    if (d.t < 0.9) { d.vy += 300 * dt; d.y += d.vy * dt; if (d.y > d.gy) { d.y = d.gy; d.vy *= -0.3; } }
    else {
      const k = Math.min(1, (d.t - 0.9) * 4);
      d.x += (tg[0] - d.x) * k; d.y += (tg[1] - d.y) * k;
      if (Math.hypot(tg[0] - d.x, tg[1] - d.y) < 4) d.done = true;
    }
  }
  FX.drops = FX.drops.filter(d => !d.done);
}

function line(ctx, x0, y0, x1, y1, c) {
  ctx.fillStyle = c;
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= n; i++) ctx.fillRect(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), 1, 1);
}

function disc(ctx, cx, cy, r) {
  for (let y = -Math.floor(r); y <= r; y++) { const hw = Math.round(Math.sqrt(Math.max(0, r * r - y * y))); ctx.fillRect(Math.round(cx - hw), Math.round(cy + y), hw * 2 + 1, 1); }
}
// Floor decals (goo puddles) — drawn under the enemies.
export function drawDecals(ctx) {
  for (const d of FX.decals) {
    ctx.globalAlpha = Math.min(0.7, d.life / d.max * 1.5); ctx.fillStyle = d.c;
    for (let y = -1; y <= 1; y++) { const hw = Math.round(d.w * Math.sqrt(1 - (y / 1.6) ** 2)); ctx.fillRect(Math.round(d.x - hw), d.y + y, hw * 2, 1); }
  }
  ctx.globalAlpha = 1;
}
// Light rays (chests, jackpots, victory): rotating stepped wedges.
export function drawRays(ctx, r, alphaK = 1) {
  const k = r.t / r.life, a0 = Math.min(1, r.t * 6) * (k > 0.7 ? (1 - k) / 0.3 : 1) * alphaK;
  ctx.fillStyle = r.c;
  for (let i = 0; i < r.n; i++) {
    const a = r.t * 0.8 + i * Math.PI * 2 / r.n;
    ctx.globalAlpha = 0.28 * a0;
    for (let d = 4; d < r.len * Math.min(1, r.t * 4); d += 1) { const s = Math.round(d * 0.09); ctx.fillRect(Math.round(r.x + Math.cos(a) * d) - s, Math.round(r.y + Math.sin(a) * d * 0.8), 1 + s * 2, 1); }
  }
  ctx.globalAlpha = 1;
}

// Battlefield layer (shaken with the field).
export function drawFieldFx(ctx) {
  for (const r of FX.rays) drawRays(ctx, r);
  for (const p of FX.puffs) {
    const k = p.max / p.life;
    ctx.globalAlpha = 0.55 * (1 - k); ctx.fillStyle = p.c; disc(ctx, p.x, p.y, p.r);
    ctx.globalAlpha = 0.35 * (1 - k); ctx.fillStyle = WHITE; disc(ctx, p.x - p.r * 0.3, p.y - p.r * 0.3, p.r * 0.4);
  }
  ctx.globalAlpha = 1;
  // crit impact frame: radial speed lines around the struck enemy (the white silhouette is drawn by the enemy)
  if (FX.impact) {
    const im = FX.impact;
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2 + (i % 2) * 0.2, r0 = im.r * 0.7 + 4, r1 = r0 + 10 + (i % 3) * 6;
      ctx.fillStyle = i % 2 ? WHITE : R.G[3];
      for (let d = r0; d < r1; d += 1) ctx.fillRect(Math.round(im.x + Math.cos(a) * d), Math.round(im.y + Math.sin(a) * d * 0.8), 1, 1);
    }
  }
  // level-up light pillar
  if (FX.levelUp) {
    const t = FX.levelUp.t, w = t < 0.25 ? t / 0.25 * 26 : t < 1 ? 26 : Math.max(0, 26 * (1 - (t - 1) / 0.5));
    if (w > 0) {
      const cx = A.W / 2;
      for (const [f, c, a] of [[1, R.G[2], 0.25], [0.6, R.G[3], 0.35], [0.25, WHITE, 0.6]]) {
        ctx.globalAlpha = a; ctx.fillStyle = c; const hw = Math.round(w * f / 2);
        ctx.fillRect(cx - hw, 0, hw * 2, A.L.PANEL);
      }
      ctx.globalAlpha = 1;
      if (Math.random() < 0.8) FX.parts.push({ x: cx + rnd(-w / 2, w / 2), y: A.L.PANEL - 4, vx: 0, vy: rnd(-160, -80), g: 0, life: rnd(0.4, 0.9), max: 0, c: pick([WHITE, R.G[3]]), s: 1 });
    }
  }
  for (const r of FX.rings) {
    ctx.fillStyle = r.c; ctx.globalAlpha = Math.min(1, r.life / r.max * 1.5);
    const n = Math.max(12, Math.round(r.r * 3));
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; ctx.fillRect(Math.round(r.x + Math.cos(a) * r.r), Math.round(r.y + Math.sin(a) * r.r * 0.7), 1, 1); }
  }
  ctx.globalAlpha = 1;
  for (const s of FX.slashes) {
    const k = 1 - s.life / s.max;
    const a0 = -2.4 + s.a, a1 = a0 + 2.2 * Math.min(1, k * 1.8);
    ctx.fillStyle = s.c;
    for (let a = a0 + Math.max(0, k - 0.5) * 2.2; a < a1; a += 0.08) {
      const r = s.r * (0.85 + 0.15 * Math.sin((a - a0) * 1.4));
      ctx.fillRect(Math.round(s.x + Math.cos(a) * r), Math.round(s.y + Math.sin(a) * r * 0.8), 2, 1);
    }
  }
  for (const a of FX.arcs) {
    let px = a.x0, py = a.y0;
    const n = 6;
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const nx = a.x0 + (a.x1 - a.x0) * t + (i < n ? rnd(-5, 5) : 0), ny = a.y0 + (a.y1 - a.y0) * t + (i < n ? rnd(-3, 3) : 0);
      line(ctx, px, py, nx, ny, a.c);
      if (a.thick) line(ctx, px + 1, py, nx + 1, ny, WHITE);
      px = nx; py = ny;
    }
  }
  for (const p of FX.parts) {
    const fade = 1 - p.max / p.life;
    if (fade < 0.25 && (Math.floor(p.max * 30) % 2)) continue;
    ctx.fillStyle = p.c;
    if (p.plus) { ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y), 3, 1); ctx.fillRect(Math.round(p.x), Math.round(p.y) - 1, 1, 3); }
    else ctx.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s);
  }
  // item drops with rarity beams
  for (const d of FX.drops) {
    const col = RARITY[RARITIES[d.item.r].id];
    if (d.t < 0.9 && d.item.r >= 1) {
      ctx.globalAlpha = 0.35 * (1 - d.t / 0.9) + 0.1;
      ctx.fillStyle = col;
      ctx.fillRect(Math.round(d.x) - 2, Math.round(d.y) - 60, 5, 56);
      ctx.fillRect(Math.round(d.x) - 1, Math.round(d.y) - 90, 3, 86);
      ctx.globalAlpha = 1;
    }
    itemIcon(ctx, d.item, d.x, d.y + 2, true);
  }
}

// Screen layer: texts, banners, coins, flashes (not shaken).
export function drawScreenFx(ctx) {
  const L = A.L;
  // XP orbs (fly to the XP bar)
  for (const o of FX.orbs) {
    if (o.t < o.delay) continue;
    const x = Math.round(o.x), y = Math.round(o.y);
    ctx.fillStyle = INK; ctx.fillRect(x - 1, y - 1, 3, 3);
    ctx.fillStyle = Math.floor(o.t * 12) % 2 ? R.B[3] : WHITE; ctx.fillRect(x, y, 1, 1);
  }
  drawStamp(ctx); drawLevelStats(ctx); drawSetPanel(ctx);
  for (const t of FX.texts) {
    const k = 1 - t.life / t.max;
    const y = t.y - t.rise * (1 - (1 - k) ** 2);
    if (t.life < 0.15 && Math.floor(t.life * 40) % 2) continue;
    const sc = k < t.pop / t.max ? t.scale + 1 : t.scale;
    drawText(ctx, t.s, t.x, y - (sc - 1) * 3, t.c, { align: 'center', scale: sc, outline: t.outline });
  }
  for (const b of FX.banners) {
    const k = 1 - b.life / b.max;
    const y = b.y ?? L.FLOOR - 10;
    const inK = Math.min(1, k * 8);
    if (b.life < 0.2 && Math.floor(b.life * 30) % 2) continue;
    // every banner fits the screen (W-8): shrink the scale, then ellipsise at scale 1
    let base = b.scale; while (base > 1 && drawTextWidth(b.s, base) > A.W - 8) base--;
    let sc = inK < 1 ? base + 1 : base; if (drawTextWidth(b.s, sc) > A.W - 8) sc = base;
    const s = drawTextWidth(b.s, sc) > A.W - 8 ? fitText(b.s, A.W - 8, sc) : b.s;
    drawText(ctx, s, A.W / 2, y - (sc - base) * 4, b.c, { align: 'center', scale: sc });
    if (b.sub) drawText(ctx, fitText(b.sub, A.W - 8), A.W / 2, y + 7 * base + 4, b.subc || WHITE, { align: 'center' });
  }
  for (const c of FX.coins) {
    if (c.t < c.delay) continue;
    const f = Math.floor((c.t * 10 + c.spin)) % 4;
    const x = Math.round(c.x), y = Math.round(c.y);
    ctx.fillStyle = INK; ctx.fillRect(x - 2, y - 2, f === 1 || f === 3 ? 3 : 5, 5);
    ctx.fillStyle = R.G[2]; ctx.fillRect(x - 1, y - 1, f === 1 || f === 3 ? 1 : 3, 3);
    ctx.fillStyle = R.G[3]; ctx.fillRect(x - 1, y - 1, 1, 1);
  }
}

export function drawFlash(ctx) {
  const { W, H } = A;
  if (FX.flash > 0) { ctx.globalAlpha = Math.min(0.8, FX.flash); ctx.fillStyle = FX.flashColor; ctx.fillRect(0, 0, W, A.L.PANEL); ctx.globalAlpha = 1; }
}

// "CLEARED" stamp: slams in big, settles with a thud, holds, fades.
function drawStamp(ctx) {
  const st = FX.stamp;
  if (!st) return;
  const t = st.t, L = A.L;
  if (t < 0.18) return; // lands right after the slow-mo kill
  const k = (t - 0.18) / 0.12;
  const sc = k < 1 ? 4 - 2 * k : 2;
  if (k >= 1 && !st.hit) { st.hit = true; shake(2); A.sfx('stamp'); ring(A.W / 2, L.FLOOR, st.c, 0.4, 1.5); puff(A.W / 2 - 30, L.FLOOR + 6, 3, RAMPS.S[3]); puff(A.W / 2 + 30, L.FLOOR + 6, 3, RAMPS.S[3]); }
  if (t > 1.45 && Math.floor(t * 30) % 2) return;
  const w = textWidthS(st.s, Math.round(sc)), x = Math.round(A.W / 2 - w / 2), y = Math.round(L.FLOOR - 4 - 7 * sc / 2);
  const pad = 4;
  ctx.fillStyle = INK; ctx.fillRect(x - pad - 2, y - pad - 1, w + pad * 2 + 4, 7 * sc + pad * 2 + 2);
  ctx.fillStyle = st.c; ctx.fillRect(x - pad - 1, y - pad, w + pad * 2 + 2, 1); ctx.fillRect(x - pad - 1, y + 7 * sc + pad - 1, w + pad * 2 + 2, 1);
  ctx.fillRect(x - pad - 1, y - pad, 1, 7 * sc + pad * 2); ctx.fillRect(x + w + pad, y - pad, 1, 7 * sc + pad * 2);
  drawText(ctx, st.s, x, y, st.c, { scale: Math.round(sc), outline: false });
  if (k < 1.6) { ctx.globalAlpha = 0.6 * (1 - Math.min(1, k / 1.6)); ctx.fillStyle = WHITE; ctx.fillRect(x - pad - 1, y - pad, w + pad * 2 + 2, 7 * sc + pad * 2); ctx.globalAlpha = 1; }
}
const textWidthS = (s, sc) => drawTextWidth(s) * sc;

// Level-up stats ticking from the old to the new values.
function drawLevelStats(ctx) {
  const lu = FX.levelUp;
  if (!lu || lu.D0 == null || lu.t < 0.35) return;
  const L = A.L, k = Math.min(1, Math.max(0, (lu.t - 0.5) / 0.5));
  if (lu.t > 1.9 && Math.floor(lu.t * 30) % 2) return;
  const y = L.FIELD + 58;
  const row = (label, a, b, i) => {
    const v = a + (b - a) * k, up = k >= 1;
    const s = `${label} ${fmt(Math.round(a))} > ${fmt(Math.round(v))}`;
    drawText(ctx, s, A.W / 2, y + i * 10 - (up && lu.t < 1.1 ? 1 : 0), up ? RAMPS.M[3] : WHITE, { align: 'center' });
  };
  drawText(ctx, `LEVEL ${lu.level}  FULL HEAL`, A.W / 2, y - 8, WHITE, { align: 'center' });
  row('DMG', lu.D0, lu.D1, 1); row('HP', lu.hp0, lu.hp1, 2);
  if (k > 0 && k < 1 && Math.floor(lu.t * 30) % 3 === 0) A.sfx('tick');
}

// Set piece collected: the set panel drops in, the new piece flies into its slot and snaps; 4/4 = full set burst.
const SLOTS4 = ['helm', 'chest', 'gloves', 'boots'];
function drawSetPanel(ctx) {
  const sp = FX.setPanel;
  if (!sp || sp.t === 0) return;
  const L = A.L, t = sp.t, W = A.W;
  const inK = Math.min(1, t / 0.2), outK = t > 2.3 ? (t - 2.3) / 0.3 : 0;
  const pw = 112, ph = 40, px = Math.round(W / 2 - pw / 2), py = Math.round(L.FIELD + 16 - (1 - inK) * 50 - outK * 50);
  const full = sp.owned.size >= 4;
  ctx.fillStyle = INK; ctx.fillRect(px, py, pw, ph);
  ctx.fillStyle = '#17121f'; ctx.fillRect(px + 1, py + 1, pw - 2, ph - 2);
  ctx.fillStyle = RAMPS.V[2]; ctx.fillRect(px + 1, py + 1, pw - 2, 1);
  const name = (SETS[sp.set]?.short || 'SET').toUpperCase();
  drawText(ctx, fitT(name + ` ${sp.owned.size}/4`, pw - 8), W / 2, py + 4, RAMPS.V[3], { align: 'center', outline: false });
  SLOTS4.forEach((slot, i) => {
    const sx = px + 8 + i * 25, sy = py + 14, s = 22;
    ctx.fillStyle = INK; ctx.fillRect(sx, sy, s, s - 2);
    const owned = sp.owned.has(slot), isNew = slot === sp.slot;
    ctx.fillStyle = owned && (!isNew || t > 0.75) ? '#2a2238' : '#17121f'; ctx.fillRect(sx + 1, sy + 1, s - 2, s - 4);
    const rows = ICON[SET_ICON[sp.set]?.[slot] || slot];
    if (!rows) return;
    if (isNew) {
      // fly in from the drop, snap at 0.75 s
      const fk = Math.min(1, Math.max(0, (t - 0.25) / 0.5)), e = fk * fk;
      const x = sp.x + (sx + s / 2 - sp.x) * e, y = (sp.y) + (sy + s - 4 - sp.y) * e;
      if (t > 0.25) {
        const snap = t > 0.75 && t < 0.9;
        drawSprite(ctx, rows, x, y + (snap ? 1 : 0));
        if (snap) { ctx.globalAlpha = 0.7; ctx.drawImage(tintOf(rows, WHITE), Math.round(x - compile(rows).width / 2), Math.round(y - compile(rows).height + 1)); ctx.globalAlpha = 1; }
        if (t > 0.75 && !sp.snapped) { sp.snapped = true; A.sfx('snap'); spark(sx + s / 2, sy + s / 2, [RAMPS.V[3], WHITE], 10, 50); }
      }
    } else if (owned) drawSprite(ctx, rows, sx + s / 2, sy + s - 4);
    else { ctx.globalAlpha = 0.25; drawSprite(ctx, rows, sx + s / 2, sy + s - 4, { outline: false }); ctx.globalAlpha = 1; }
  });
  if (full && t > 0.9) {
    if (!sp.fullFx) { sp.fullFx = true; FX.rays.push({ x: W / 2, y: py + ph / 2, t: 0, life: 1.6, c: RAMPS.V[3], n: 12, len: 90 }); flash(RAMPS.V[3], 0.4); A.sfx('level'); }
    if (Math.floor(t * 8) % 2) drawText(ctx, 'FULL SET!', W / 2, py + ph + 3, RAMPS.G[3], { align: 'center' });
  }
}
const fitT = (s, w) => { while (s.length > 1 && drawTextWidth(s) > w) s = s.slice(0, -1); return s; };
