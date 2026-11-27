// Consumable belt (view): 3 small slots on the left edge of the battlefield, above the HP row; active effects
// with draining bars above them; per-item juice when used.
import { RAMPS, INK, WHITE, UI } from '../../../gfx/palette.js';
import { drawSprite } from '../../../gfx/sprite.js';
import { ICON } from '../../../art/sprites.js';
import { A, rect, region, alpha, text, clamp } from '../../../ui/kit.js';
import { SCREEN_OVERLAYS } from '../../../ui/fight.js';
import { FX, onFx, spark, banner, flash, shake, ring, floatText } from '../../../ui/fx.js';
import { registerSfx, tone, noise } from '../../../audio.js';
import { CONSUMABLES, useConsumable, canUse } from '../belt.js';
import { M } from '../common.js';

const R = RAMPS;
registerSfx('boom', () => { noise(0.4, 0.5, 120); tone(90, 30, 0.4, 'sine', 0.45); noise(0.15, 0.3, 1500, 0.02); });
registerSfx('gulp', () => { tone(300, 600, 0.08, 'triangle', 0.15); tone(400, 800, 0.08, 'triangle', 0.12, 0.1); });
const BUFF_ICON = { spice: 'c_spice', brick: 'c_brick', frost: 'c_frost', focus: 'c_focus', whirl: 'c_totem' };
const BUFF_MAX = { spice: 15, brick: 6, frost: 15, focus: 3, whirl: 10 };
const fly = []; // icons flying from the belt into the field

export function beltRect(i) { const s = 15, L = A.L; return { x: 3, y: L.PANEL - 4 - (3 - i) * (s + 2), s }; }

SCREEN_OVERLAYS.push((G, run) => {
  if (!run || ['dead', 'victory', 'riftdone', 'boon', 'merchant', 'event'].includes(run.phase)) return;
  const belt = M(G.profile).belt, ctx = A.ctx;
  // active effects: icon + draining bar, stacked above the belt
  const buffs = Object.entries(G.p.buffs || {}).filter(([, t]) => t > 0);
  buffs.forEach(([k, t], j) => {
    const y = beltRect(0).y - 14 - j * 12, x = 3;
    rect(x, y, 15, 11, INK); rect(x + 1, y + 1, 13, 9, UI.panel);
    drawSprite(ctx, ICON[BUFF_ICON[k]], x + 8, y + 9, { outline: false });
    rect(x + 16, y + 4, 12, 3, INK); rect(x + 17, y + 5, Math.round(10 * clamp(t / BUFF_MAX[k], 0, 1)), 1, t < 2 && Math.floor(A.t * 8) % 2 ? WHITE : R.G[3]);
  });
  // tinted edges while Frostbite / Focus run
  if ((G.p.buffs?.frost || 0) > 0) edge(R.B[2], 0.3);
  if ((G.p.buffs?.focus || 0) > 0) edge(WHITE, 0.25 + 0.15 * Math.sin(A.t * 20));
  if (!belt.some(Boolean) && !buffs.length) return; // nothing on the belt: keep the field clean
  for (let i = 0; i < 3; i++) {
    const { x, y, s } = beltRect(i), id = belt[i];
    const pressed = A.pressed && A.pressed.x === x && A.pressed.y === y;
    if (!id) { alpha(0.35, () => { rect(x, y, s, s, INK); rect(x + 1, y + 1, s - 2, s - 2, UI.panel); }); continue; }
    const ok = canUse(G, i);
    rect(x, y, s, s, INK);
    rect(x + 1, y + 1, s - 2, s - 2, pressed ? UI.panelEdge : UI.panelHi);
    if (ok) rect(x + 1, y + 1, s - 2, 1, Math.floor(A.t * 2 + i) % 2 ? R.G[3] : R.G[2]);
    alpha(ok ? 1 : 0.4, () => drawSprite(ctx, ICON[CONSUMABLES[id].icon], x + Math.round(s / 2), y + s - 3 + (pressed ? 1 : 0), { outline: false }));
    const ii = i;
    region(x - 2, y - 1, s + 6, s + 2, { onDown: () => { if (useConsumable(G, ii)) fly.push({ id, x: x + s / 2, y: y + s / 2, t: A.t }); else A.sfx('deny'); }, button: true });
  }
  // flying icons
  for (const f of fly) {
    const k = (A.t - f.t) / 0.35;
    const tx = A.W / 2, ty = A.L.FLOOR + 20, e = k * k;
    const x = f.x + (tx - f.x) * e, y = f.y + (ty - f.y) * e - Math.sin(k * Math.PI) * 30;
    drawSprite(ctx, ICON[CONSUMABLES[f.id].icon], Math.round(x), Math.round(y));
    if (k >= 1 && !f.hit) { f.hit = true; spark(tx, ty, [R.G[3], WHITE], 10, 50); }
  }
  for (let i = fly.length - 1; i >= 0; i--) if (A.t - fly[i].t > 0.4) fly.splice(i, 1);
});
function edge(c, a) {
  const { ctx, W, L } = A;
  ctx.fillStyle = c;
  for (let i = 0; i < 4; i++) { ctx.globalAlpha = a * (1 - i / 4); ctx.fillRect(0, L.FIELD + i, W, 1); ctx.fillRect(i, L.FIELD, 1, L.PANEL - L.FIELD); ctx.fillRect(W - 1 - i, L.FIELD, 1, L.PANEL - L.FIELD); ctx.fillRect(0, L.PANEL - 1 - i, W, 1); }
  ctx.globalAlpha = 1;
}

// per-item juice (fires after the sim applied the effect)
const foes = view => A.game.enemies.filter(e => !e.dead && !e.object).map(e => view.pos[e.uid]).filter(Boolean);
onFx('belt', (ev, view) => {
  const L = A.L, y = L.FLOOR + 6;
  switch (ev.id) {
    case 'bomb': A.sfx('boom'); flash(WHITE, 0.7); shake(4); for (const p of foes(view)) { spark(p.x, p.mid, [R.O[3], R.G[3], R.S[3], WHITE], 14, 90); ring(p.x, p.mid, R.O[3], 0.5); } banner('BOOM!', R.O[3], { life: 0.8, y }); break;
    case 'spice': A.sfx('frenzy'); flash(R.O[2], 0.35); banner('SPICY!', R.O[3], { life: 1, y, scale: 2 }); break;
    case 'charge': A.sfx('charge'); flash(R.B[3], 0.3); banner('+5 SHIELD CHARGES', R.B[3], { life: 1.1, y, scale: 1 }); for (let i = 0; i < 3; i++) ring(A.W - 20, L.ACT + 12, R.B[3], 0.4 + i * 0.15); break;
    case 'brick': A.sfx('crit'); spark(A.W / 2, y, [WHITE, R.S[3]], 16, 70); banner('RAZOR SHARP', WHITE, { life: 1, y, scale: 1 }); break;
    case 'napalm': A.sfx('ignite'); for (const p of foes(view)) spark(p.x, p.mid, [R.O[3], R.O[2], R.R[2]], 12, 50, { g: -40 }); banner('NAPALM!', R.O[3], { life: 1, y }); break;
    case 'frost': A.sfx('freeze'); flash(R.B[3], 0.45); banner('FROSTBITE', R.B[3], { life: 1, y }); for (const p of foes(view)) spark(p.x, p.mid, [R.B[3], WHITE], 8, 40); break;
    case 'focus': A.sfx('level'); flash(WHITE, 0.3); banner('FOCUS!', WHITE, { life: 0.9, y, scale: 2 }); break;
    case 'totem': A.sfx('zap'); banner('WHIRL TOTEM', R.G[3], { life: 1, y, scale: 1 }); ring(A.W / 2, y + 20, R.G[3], 0.6); break;
    case 'smart': A.sfx('level'); flash(WHITE, 0.6); banner('RESET!', R.B[3], { life: 1, y, scale: 2 }); break;
    case 'meat': case 'sushi': A.sfx('gulp'); banner(ev.id === 'sushi' ? 'FULL HEAL!' : 'YUM!', R.M[3], { life: 0.9, y, scale: 1 }); break;
  }
});
onFx('whirl', (ev, view) => { for (const p of foes(view)) if (Math.random() < 0.5) ring(p.x, p.mid, R.G[3], 0.25, 1.5); });
onFx('beltadd', ev => { A.sfx('drop'); const r = beltRect(ev.slot); ring(r.x + 7, r.y + 7, R.G[3], 0.5); });
onFx('buffend', ev => { floatText(20, beltRect(0).y - 10, 'FADED', R.S[3], { life: 0.6 }); });
void FX; void text;
