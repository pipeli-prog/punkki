// Enemy life: idle frames (blink, breathing, wing flap, flicker, march) and entrance animations.
// Both are registries so new content can add its own without touching this file:
//   IDLE[sprite]      = { blink: { chars, with, rows? }, frames: (rows, t, e) => rows | { rows, pad } }
//   ENTRANCES[name]   = (e, k, o) => pose   (k = 0..1 progress; o = { x, feet, w, h, W, L, first })
//   enemy def `entrance: 'name'` picks one; otherwise ENTRANCE_BY_SPRITE, elites always 'burst'.
// A pose is { dx, dy, sx, sy, alpha, hide, white } applied by fight.js drawEnemies.
import { RAMPS, INK, WHITE } from '../gfx/palette.js';
import { A, ease, clamp } from './kit.js';
import { FX, spark, shake, flash, puff, ring } from './fx.js';

const R = RAMPS;

// ---------------------------------------------------------------- idle frames
const variants = new Map();
export function variant(rows, key, make) {
  let m = variants.get(rows);
  if (!m) variants.set(rows, m = new Map());
  if (!m.has(key)) m.set(key, make(rows));
  return m.get(key);
}
function blinkRows(rows, b) {
  return rows.map((r, y) => (b.rows && !b.rows.includes(y)) ? r : [...r].map(ch => (b.chars.includes(ch) ? b.with : ch)).join(''));
}
// wings: shift every column outside [x0, x1] vertically by its distance from the body (f = -1 up … +1 down)
export function flapRows(rows, x0, x1, f, pad = 3) {
  const w = Math.max(...rows.map(r => r.length)), h = rows.length + pad * 2;
  const out = Array.from({ length: h }, () => Array(w).fill('.'));
  rows.forEach((r, y) => [...r].forEach((ch, x) => {
    if (ch === '.') return;
    const d = x < x0 ? x0 - x : x > x1 ? x - x1 : 0;
    const yy = y + pad + Math.round(d * f * 0.4);
    if (yy >= 0 && yy < h) out[yy][x] = ch;
  }));
  return out.map(r => r.join(''));
}
export const shiftRows = (rows, from, to, dx) => rows.map((r, y) => (y < from || y > to) ? r : dx > 0 ? '.' + r.slice(0, -1) : r.slice(1) + '.');

export const IDLE = {};

// rows to draw for an enemy right now (+ vertical padding added by the frame, to keep the feet in place)
export function idleRows(e, rows, t) {
  const spec = IDLE[e.sprite];
  if (!spec) return { rows, pad: 0 };
  let out = rows, pad = 0;
  if (spec.frames) { const r = spec.frames(rows, t, e); if (Array.isArray(r)) out = r; else { out = r.rows; pad = r.pad; } }
  const blinking = spec.blink && e.state !== 'windup' && ((t + e.uid * 0.77) % 3.1) < 0.12;
  if (blinking) out = variant(out, 'blink', r => blinkRows(r, spec.blink));
  return { rows: out, pad };
}
// stepped breathing: ground enemies sink 1 px on alternate beats (pixel-art 2-frame breath)
export const breath = (e, t) => (!e.flying && !e.object && Math.floor(t * 1.6 + e.uid * 0.37) % 2 ? 1 : 0);

// ---------------------------------------------------------------- entrances
// fallback when an enemy def has no `entrance`
export const ENTRANCE_BY_SPRITE = { goblin: 'peek', chest: 'thud' };
const once = new Map(); // uid -> Set of fired cues
function cue(e, name) { let s = once.get(e.uid); if (!s) once.set(e.uid, s = new Set()); if (s.has(name)) return false; s.add(name); if (once.size > 200) once.delete(once.keys().next().value); return true; }
const side = (e, W) => (e.x < 0.5 ? -1 : 1);

export const ENTRANCES = {
  // rats scurry in from the nearest side with little hops and dust
  scurry(e, k, o) {
    const s = side(e, o.W), from = s < 0 ? -o.x - o.w : o.W - o.x + o.w;
    const kk = ease.out(k);
    if (k < 0.95 && Math.random() < 0.5) puff(o.x + from * (1 - kk) - s * o.w * 0.4, o.feet, 1, R.F[2]);
    if (cue(e, 'sfx')) A.sfx('scurry');
    return { dx: Math.round(from * (1 - kk)), dy: -Math.abs(Math.round(Math.sin(k * 26) * 2 * (1 - k))), flipTo: s > 0 };
  },
  // ants march in a line from the side, steady pace
  march(e, k, o) {
    const s = o.x < o.W / 2 ? -1 : 1, from = s < 0 ? -o.x - o.w - 4 : o.W - o.x + o.w + 4;
    if (cue(e, 'sfx') && e.enterIdx === 0) A.sfx('scurry');
    return { dx: Math.round(from * (1 - ease.out(k))), dy: -(Math.floor(k * 18) % 2) };
  },
  // bats swoop down from the ceiling in an arc, overshoot, settle
  swoop(e, k, o) {
    const s = side(e, o.W);
    const dx = Math.round(-s * 50 * (1 - ease.out(k)));
    const dip = Math.sin(clamp(k * 1.25, 0, 1) * Math.PI) * 12;
    const dy = Math.round(-(o.feet) * (1 - ease.out(Math.min(1, k * 1.3))) + dip * (k > 0.4 ? 1 : 0));
    if (cue(e, 'sfx')) A.sfx('flap');
    return { dx, dy };
  },
  // slimes drop from the ceiling and splat
  drop(e, k, o) {
    const fall = 0.55;
    if (k < fall) { const kk = ease.in(k / fall); return { dy: -Math.round((o.feet + 10) * (1 - kk)), sx: 0.85, sy: 1.2 }; }
    if (cue(e, 'land')) { puff(o.x, o.feet, 4, R.T[2]); spark(o.x, o.feet - 2, [R.T[3], R.T[2], R.T[1]], 10, 50, { up: 30, size: 2 }); shake(1); A.sfx('splat'); }
    const b = (k - fall) / (1 - fall), sq = Math.exp(-b * 5) * Math.cos(b * 14);
    return { sx: 1 + 0.4 * sq, sy: 1 - 0.4 * sq };
  },
  // wisps fade in with a flicker as motes gather
  flicker(e, k, o) {
    if (Math.random() < 0.5) { const a = Math.random() * 6.28, r = 16 * (1 - k); FX.parts.push({ x: o.x + Math.cos(a) * r, y: o.feet - o.h / 2 - 30 + Math.sin(a) * r, vx: -Math.cos(a) * 20, vy: -Math.sin(a) * 20, g: 0, life: 0.3, max: 0, c: Math.random() < 0.5 ? R.B[3] : WHITE, s: 1 }); }
    if (cue(e, 'sfx')) A.sfx('wisp');
    const on = Math.random() < 0.25 + k * 0.9;
    return { alpha: on ? Math.min(1, 0.3 + k) : 0.1, white: k > 0.85 && k < 0.95 };
  },
  // golden goblin: peeks in from the edge, ducks, then dashes to the middle
  peek(e, k, o) {
    const edge = o.W - o.x - 6;
    if (k < 0.5) {
      const pk = k / 0.5, show = Math.sin(Math.min(1, pk * 1.5) * Math.PI);
      if (cue(e, 'peek')) A.sfx('squeak');
      return { dx: Math.round(edge + o.w * (0.5 - 0.45 * show)), flipTo: false };
    }
    const rk = ease.out((k - 0.5) / 0.5);
    if (Math.random() < 0.6) puff(o.x + edge * (1 - rk) + 8, o.feet, 1, R.G[2]);
    if (cue(e, 'run')) A.sfx('scurry');
    return { dx: Math.round(edge * (1 - rk)), dy: -Math.abs(Math.round(Math.sin(k * 30) * 3)), flipTo: false };
  },
  // chests fall into a beam of light and land with a thud
  thud(e, k, o) {
    if (k < 0.6) return { dy: -Math.round((o.feet + 10) * (1 - ease.in(k / 0.6))), beam: 1 - k };
    if (cue(e, 'land')) { puff(o.x, o.feet, 6, R.F[2]); shake(2); A.sfx('thud'); spark(o.x, o.feet - 10, [R.G[3], WHITE], 12, 60, { up: 30 }); }
    const b = (k - 0.6) / 0.4, sq = Math.exp(-b * 5) * Math.cos(b * 12) * 0.25;
    return { sx: 1 + sq, sy: 1 - sq, beam: 0.4 * (1 - b) };
  },
  // elites: dark aura gathers, then they burst in with a shockwave
  burst(e, k, o) {
    const cy = o.feet - o.h / 2;
    if (k < 0.45) {
      if (Math.random() < 0.9) { const a = Math.random() * 6.28, r = 34 * (1 - k / 0.45) + 6; FX.parts.push({ x: o.x + Math.cos(a) * r, y: cy + Math.sin(a) * r * 0.7, vx: -Math.cos(a) * 60, vy: -Math.sin(a) * 40, g: 0, life: 0.18, max: 0, c: Math.random() < 0.6 ? R.V[1] : R.R[2], s: 1 }); }
      if (cue(e, 'gather')) A.sfx('aura');
      return { hide: true, aura: k / 0.45 };
    }
    if (cue(e, 'burst')) {
      ring(o.x, cy, R.V[2], 0.5, 2); ring(o.x, cy, R.R[3], 0.35); flash(R.R[1], 0.35); shake(3);
      spark(o.x, cy, [R.V[3], R.R[3], INK, WHITE], 26, 110);
      puff(o.x, o.feet, 6, R.S[2]); A.sfx('burst');
    }
    const b = (k - 0.45) / 0.55, s = 1 + 0.35 * Math.exp(-b * 6);
    return { sx: s, sy: s, white: b < 0.12 };
  },
  // bosses: drop from above, heavy landing
  bossdrop(e, k, o) {
    if (k < 0.55) return { dy: -Math.round((o.feet + 20) * (1 - ease.in(k / 0.55))), sx: 0.9, sy: 1.15 };
    if (cue(e, 'land')) { shake(4); flash(WHITE, 0.3); puff(o.x, o.feet, 10, R.S[2]); ring(o.x, o.feet, R.S[3], 0.5, 1.5); A.sfx('heavy'); }
    const b = (k - 0.55) / 0.45, sq = Math.exp(-b * 5) * Math.cos(b * 12) * 0.3;
    return { sx: 1 + sq, sy: 1 - sq };
  },
};

// pose for an entering enemy, or null when it has arrived
export function entrancePose(G, e, o) {
  if (!e.enter) return null;
  const age = G.time - e.born;
  if (age >= e.enter) return null;
  if (age < e.enterDelay) return { hide: true };
  const k = clamp((age - e.enterDelay) / e.enterDur, 0, 1);
  const name = e.elite ? 'burst' : e.def.entrance || ENTRANCE_BY_SPRITE[e.sprite] || 'drop';
  return (ENTRANCES[name] || ENTRANCES.drop)(e, k, o);
}
