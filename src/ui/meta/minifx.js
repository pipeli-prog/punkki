// Tiny in-screen juice for menu screens (sparks, float text, flashes), drawn by the screen that owns it.
import { A } from '../kit.js';
import { drawText } from '../../gfx/font.js';

let parts = [], floats = [], flashes = [];
const rnd = (a, b) => a + Math.random() * (b - a);
export function sparks(x, y, cols, n = 14, speed = 60, up = 30) {
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = rnd(0.3, 1) * speed; parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - up, life: rnd(0.3, 0.7), t: 0, c: cols[i % cols.length] }); }
}
export function floater(x, y, s, c) { floats.push({ x, y, s, c, t: 0, life: 0.9 }); }
export function flashBox(x, y, w, h, c) { flashes.push({ x, y, w, h, c, t: 0, life: 0.25 }); }
export function drawMiniFx() {
  const ctx = A.ctx, dt = 1 / 60;
  for (const f of flashes) { f.t += dt; ctx.globalAlpha = Math.max(0, 1 - f.t / f.life) * 0.8; ctx.fillStyle = f.c; ctx.fillRect(f.x, f.y, f.w, f.h); }
  for (const p of parts) { p.t += dt; p.vy += 120 * dt; p.x += p.vx * dt; p.y += p.vy * dt; ctx.globalAlpha = Math.max(0, 1 - p.t / p.life); ctx.fillStyle = p.c; ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1); }
  ctx.globalAlpha = 1;
  for (const f of floats) { f.t += dt; const k = f.t / f.life; ctx.globalAlpha = Math.max(0, 1 - k * k); drawText(ctx, f.s, f.x, f.y - k * 14, f.c, { align: 'center' }); }
  ctx.globalAlpha = 1;
  parts = parts.filter(p => p.t < p.life); floats = floats.filter(f => f.t < f.life); flashes = flashes.filter(f => f.t < f.life);
}
