// Event rooms (view): the prop/NPC on stage, a dialog card with real choices, minigame launch + result,
// flee timer bars on goblins/willows/gamblers, variant auras and secret-encounter juice.
import { RAMPS, INK, WHITE, UI } from '../../../gfx/palette.js';
import { compile } from '../../../gfx/sprite.js';
import { ENEMY } from '../../../art/sprites.js';
import { fmt } from '../../../data/balance.js';
import { A, rect, text, alpha, panel, button, textBox, fitText, clamp, ease } from '../../../ui/kit.js';
import { registerPhaseView } from '../../../ui/screens/registry.js';
import { ENEMY_DECOR } from '../../../ui/fight.js';
import { FX, onFx, spark, banner, floatText, flash, shake, ring } from '../../../ui/fx.js';
import { registerSfx, tone, noise } from '../../../audio.js';
import { startMinigame, minigameOpen } from '../../../ui/minigames/index.js';
import { EVENTS, eventAct, gamblerStakes } from '../events.js';

const R = RAMPS;
const PROP = { fountain: 'fountain', altar: 'altar', gambler: 'gambler', lockpick: 'lockchest', conduit: 'pedestal', rocks: 'rockpile' };
const COL = { fountain: R.B[3], altar: R.V[3], gambler: R.G[3], lockpick: R.G[3], conduit: R.V[3], rocks: R.O[3] };
registerSfx('secret', () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, f, 0.09, 'square', 0.1, i * 0.06)));
registerSfx('curse', () => { tone(220, 55, 0.6, 'sawtooth', 0.2); noise(0.5, 0.2, 300); });
registerSfx('splash', () => { noise(0.25, 0.25, 1800); tone(500, 900, 0.2, 'sine', 0.12); });
registerSfx('rumble2', () => { noise(0.8, 0.4, 80); tone(50, 35, 0.8, 'sine', 0.35); });

let ui = { ev: null, t0: 0 };
function stageProp(id, cx, feet, sc, t) {
  const rows = ENEMY[PROP[id]];
  if (!rows) return;
  const c = compile(rows), bob = id === 'gambler' || id === 'conduit' ? Math.round(Math.sin(t * 2.4) * 1.5) : 0;
  A.ctx.drawImage(c, Math.round(cx - c.width * sc / 2), Math.round(feet - c.height * sc + bob), c.width * sc, c.height * sc);
  // ambient per prop
  if (id === 'fountain' && Math.random() < 0.5) FX.parts.push({ x: cx + (Math.random() - 0.5) * 10, y: feet - c.height * sc + 6, vx: (Math.random() - 0.5) * 30, vy: -20 - Math.random() * 20, g: 90, life: 0.6, max: 0, c: Math.random() < 0.5 ? R.B[3] : WHITE, s: 1 });
  if (id === 'altar' && Math.random() < 0.4) for (const s of [-1, 1]) FX.parts.push({ x: cx + s * 16 * sc / 2, y: feet - c.height * sc + 2, vx: (Math.random() - 0.5) * 6, vy: -18, g: -10, life: 0.5, max: 0, c: Math.random() < 0.5 ? R.V[3] : R.O[3], s: 1 });
  if (id === 'conduit' && Math.random() < 0.4) { const a = Math.random() * 6.28; FX.parts.push({ x: cx + Math.cos(a) * 14, y: feet - c.height * sc + 8 + Math.sin(a) * 8, vx: -Math.cos(a) * 20, vy: -Math.sin(a) * 12, g: 0, life: 0.4, max: 0, c: R.V[3], s: 1 }); }
  if (id === 'lockpick' && Math.random() < 0.15) FX.parts.push({ x: cx + (Math.random() - 0.5) * 30, y: feet - 10 - Math.random() * 14, vx: 0, vy: -10, g: 0, life: 0.5, max: 0, c: R.G[3], s: 1, plus: true });
}

function drawEvent() {
  const { W, L, game: G } = A;
  const run = G.run, ev = run.ev, E = EVENTS[ev], evs = run.evs || {};
  if (ui.ev !== run.room + ev) { ui = { ev: run.room + ev, t0: A.t }; }
  const t = A.t - ui.t0, k = ease.out(clamp(t / 0.4, 0, 1));
  alpha(0.3 * k, () => rect(0, L.FIELD, W, L.PANEL - L.FIELD, INK));
  // the prop / NPC stands in the room, the dialog card sits at the bottom of the field
  const ph = 84, py = L.PANEL - ph - 3 + Math.round((1 - k) * 30);
  stageProp(ev, W / 2, py - 6, ENEMY[PROP[ev]]?.[0]?.length > 18 ? 2 : 3, A.t);
  panel(5, py, W - 10, ph, { fill: UI.panel, top: COL[ev] || WHITE });
  text(E.name.toUpperCase(), W / 2, py + 5, COL[ev] || WHITE, { align: 'center' });
  // the description is a first-visit hint only (the buttons say the rest)
  const seen = (G.profile.meta ||= {}).evSeen ||= {}, vkey = `${G.profile.stats.runs}-${run.room}`;
  seen[ev] ??= vkey;
  if (seen[ev] === vkey) textBox(E.desc.toUpperCase(), 10, py + 15, W - 20, 18, R.S[3], { align: 'center', lineH: 9 });
  if (k < 1) return;
  const by = py + ph - 41, bw = W - 20, act = (a, arg) => { if (eventAct(G, a, arg) === false) A.sfx('deny'); };
  const mg = (id, opts = {}) => startMinigame(id, { ...opts, onDone: res => (res.skipped ? (eventAct(G, 'leave'), []) : eventAct(G, id, res)) });
  // result reported, minigame closed → continue to the doors
  if (evs.step === 'result') { if (!minigameOpen()) eventAct(G, 'finish'); return; }
  switch (ev) {
    case 'fountain':
      button(10, by, bw, 17, 'DRINK: HEAL 50%', () => { A.sfx('splash'); act('drink'); }, { variant: 'green' });
      button(10, by + 20, bw, 17, 'OFFER 20% HP: A BOON', () => { A.sfx('splash'); act('offer'); }, { variant: 'blue' });
      break;
    case 'altar':
      button(10, by, bw, 17, 'ACCEPT A CURSE', () => { A.sfx('curse'); flash(R.V[2], 0.5); shake(3); act('curse'); }, { variant: 'red' });
      button(10, by + 20, bw, 17, 'WALK AWAY', () => act('leave'), { variant: 'dim' });
      break;
    case 'gambler': {
      if (evs.step === 'cups') { if (!minigameOpen() && !evs.mg) { evs.mg = 1; mg('cups', { stake: evs.stake, allowLeave: false }); } break; }
      const [lo, hi] = gamblerStakes(G), half = Math.floor((bw - 4) / 2);
      button(10, by, half, 17, `BET ${fmt(lo)}`, () => act('bet', 0), { variant: 'gold', disabled: G.profile.gold < lo });
      button(14 + half, by, half, 17, `BET ${fmt(hi)}`, () => act('bet', 1), { variant: 'red', disabled: G.profile.gold < hi });
      button(10, by + 20, bw, 17, 'NOT TODAY', () => act('leave'), { variant: 'dim' });
      break;
    }
    case 'lockpick':
      button(10, by, bw, 17, 'PICK THE LOCK', () => mg('lockpick'), { variant: 'gold' });
      button(10, by + 20, bw, 17, 'WALK AWAY', () => act('leave'), { variant: 'dim' });
      break;
    case 'conduit':
      button(10, by, bw, 17, 'CHANNEL THE CORE', () => mg('conduit'), { variant: 'blue' });
      button(10, by + 20, bw, 17, 'WALK AWAY', () => act('leave'), { variant: 'dim' });
      break;
    case 'rocks':
      if (t < 1.4) { if (t > 0.45 && !ui.rumble) { ui.rumble = 1; A.sfx('rumble2'); shake(3); } text('THE CEILING CRACKS...', W / 2, by + 10, Math.floor(A.t * 6) % 2 ? R.O[3] : WHITE, { align: 'center' }); }
      else if (!evs.mg && !minigameOpen()) { evs.mg = 1; mg('rocks', { allowLeave: false }); }
      break;
  }
}
registerPhaseView('event', drawEvent);

// flee timer bar over goblins / willows / gamblers; ⭐ / rare / epic auras
ENEMY_DECOR.push((e, g) => {
  const { ctx, x, top, feet, t } = g;
  if (e.fleeMax && !e.dead && !e.def.hazard) {
    const k = clamp(e.flee / e.fleeMax, 0, 1), w = 26, y = Math.round(top - 9);
    rect(Math.round(x - w / 2) - 1, y - 1, w + 2, 4, INK);
    rect(Math.round(x - w / 2), y, Math.round(w * k), 2, k < 0.3 ? (Math.floor(t * 8) % 2 ? R.R[3] : R.R[2]) : R.G[3]);
    if (e.secret && A.t % 1 < 0.6) text('SECRET!', x, y - 9, R.G[3], { align: 'center' });
  }
  if (e.variant && !e.dead) {
    const col = e.variant === 'shiny' ? R.G[3] : e.variant === 'epic' ? R.V[3] : R.B[3];
    const n = e.variant === 'rare' ? 1 : 2;
    for (let i = 0; i < n; i++) if (Math.random() < 0.5) FX.parts.push({ x: x + (Math.random() - 0.5) * g.w, y: feet - Math.random() * g.h, vx: 0, vy: -14 - Math.random() * 10, g: 0, life: 0.5, max: 0, c: Math.random() < 0.6 ? col : WHITE, s: 1, plus: e.variant === 'shiny' && Math.random() < 0.3 });
    ctx.globalAlpha = 0.25 + 0.15 * Math.sin(t * 5);
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(x - g.w / 2 - 1), Math.round(feet - 1), Math.round(g.w + 2), 2);
    ctx.globalAlpha = 1;
    const ty = Math.round(top - (e.fleeMax ? 20 : 12));
    if (e.variant === 'rare') { rect(x - 2, ty + 1, 5, 3, INK); rect(x - 1, ty, 3, 5, INK); rect(x - 1, ty + 1, 3, 3, col); rect(x, ty + 2, 1, 1, WHITE); }
    else text(e.variant === 'shiny' ? 'LEGEND' : 'EPIC', x, ty - 2, col, { align: 'center' });
  }
  if (e.phased) { ctx.globalAlpha = 0.5; ctx.fillStyle = R.V[3]; ctx.fillRect(Math.round(x - g.w / 2), Math.round(top), Math.round(g.w), Math.round(feet - top)); ctx.globalAlpha = 1; }
});

// juice for this pack's sim events
const posOf = uid => A.fightView?.pos?.[uid];
onFx('secret', ev => { A.sfx('secret'); flash(R.G[3], 0.35); banner('SECRET ENCOUNTER!', R.G[3], { life: 1.4, y: A.L.FIELD + 22, scale: 1 }); });
onFx('variant', ev => { if (ev.v === 'epic') { A.sfx('warn'); banner('EPIC FOE!', R.V[3], { life: 1, y: A.L.FIELD + 22, scale: 1 }); } });
onFx('curse', ev => { banner('CURSED', R.V[3], { life: 1.2, y: A.L.FLOOR - 10 }); });
onFx('fountain', ev => { ring(A.W / 2, A.L.FLOOR + 20, R.B[3], 0.6); spark(A.W / 2, A.L.FLOOR + 10, [R.B[3], WHITE], 16, 60); });
onFx('rescued', ev => { flash(R.G[3], 0.3); banner('RESCUED!', R.G[3], { life: 1.2, y: A.L.FLOOR - 10, scale: 1 }); A.sfx('level'); });
onFx('gamblechest', ev => { A.sfx('chest'); });
onFx('phased', ev => { A.sfx('wisp'); });
onFx('shuffle', ev => { A.sfx('whoosh'); flash(R.V[2], 0.15); });
onFx('regen', ev => { });
onFx('phoenixheart', ev => { flash(R.O[3], 0.8); shake(4); A.sfx('bigcrit'); banner('PHOENIX HEART', R.O[3], { life: 1.5, y: A.L.FLOOR - 10 }); });
onFx('shinykill', ev => { flash(R.G[3], 0.6); A.sfx('level'); });
onFx('riftkey', ev => { A.sfx('epic'); });
void floatText; void panel; void fitText; void posOf; void UI;
