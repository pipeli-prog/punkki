// HUD strip (room track, gold, gems, settings cog), bottom panel (HP/XP, weapon, skills, shield) and tabs.
import { RAMPS, INK, WHITE, UI, RARITY } from '../gfx/palette.js';
import { drawSprite } from '../gfx/sprite.js';
import { ICON } from '../art/sprites.js';
import { fmt, SCALE, PLAYER } from '../data/balance.js';
import { RARITIES } from '../data/items.js';
import { SKILLS } from '../data/skills.js';
import { A, rect, text, textWidth, icon, region, alpha } from './kit.js';
import { FX } from './fx.js';
import { itemIcon } from './icons.js';
import * as C from '../sim/combat.js';

const R = RAMPS;
const TYPE_COL = { fight: R.M[3], elite: R.R[2], treasure: R.G[2], trap: R.O[2], shrine: R.B[3], event: R.V[3], merchant: R.G[3], mini: R.O[2], boss: R.R[2], wave: R.O[3], special: R.G[3] };

export function drawHudStrip(openSettings) {
  const { W, L, game: G } = A;
  const y0 = L.HUD;
  alpha(0.6, () => rect(0, y0, W, 13, INK));
  const y = y0 + 3;
  // settings cog (left)
  icon('cog', 7, y + 8, { outline: false });
  region(0, y0, 16, 13, { onTap: openSettings, button: true });
  // currencies (right)
  FX.goldShown += (A.game.profile.gold - FX.goldShown) * 0.25;
  if (Math.abs(A.game.profile.gold - FX.goldShown) < 1) FX.goldShown = A.game.profile.gold;
  let x = W - 3;
  const gems = fmt(G.profile.gems);
  x -= textWidth(gems); text(gems, x, y, R.B[3], { outline: false }); x -= 10;
  drawSprite(A.ctx, ICON.gem, x + 4, y + 7, { outline: false }); x -= 7;
  const gold = fmt(FX.goldShown);
  x -= textWidth(gold);
  text(gold, x, y - (FX.goldBump > 0.5 ? 1 : 0), FX.goldBump > 0.3 ? WHITE : R.G[3], { outline: false }); x -= 9;
  drawSprite(A.ctx, ICON.coin, x + 4, y + 7 - (FX.goldBump > 0.5 ? 1 : 0), { outline: false });
  A.goldPos = [x + 4, y + 3];
  if (!(A.tab === 'fight' && G.run && G.run.phase !== 'victory' && G.run.phase !== 'dead')) { // currency info popups (meta)
    region(x, y0, W - 3 - x - textWidth(gems) - 17, 13, { onTap: () => { A.curInfo = 'gold'; A.modal = 'curinfo'; A.sfx('ui'); }, button: true });
    region(W - 3 - textWidth(gems) - 12, y0, textWidth(gems) + 12, 13, { onTap: () => { A.curInfo = 'gems'; A.modal = 'curinfo'; A.sfx('ui'); }, button: true });
  }
  // room track = the run's room plan (src/sim/runflow.js): fight dots, "?" surprises, a fork at choice points,
  // skulls for the mini-boss and boss; rooms already played show their real type.
  const run = G.run;
  const plan = run?.plan, n = plan?.length || 12;
  const x0 = 20, x1 = x - 12, ty = y + 2;
  rect(x0, ty + 1, x1 - x0, 1, UI.panelEdge);
  const cur = run && !['victory', 'riftdone'].includes(run.phase) ? run.room : run ? n + 1 : 0;
  const glyph = (rows, xx, col) => rows.forEach((r, j) => { for (let k = 0; k < 3; k++) if (r[k] === '#') rect(xx - 1 + k, ty - 1 + j, 1, 1, col); });
  for (let i = 0; i < n; i++) {
    const xx = Math.round(x0 + (x1 - x0) * i / Math.max(1, n - 1));
    const done = i + 1 < cur, here = i + 1 === cur, e = plan?.[i] || { type: i === 5 ? 'mini' : i === 11 ? 'boss' : 'fight' };
    const type = e.took?.type || e.type;
    if (type === 'mini' || type === 'boss') {
      if (here && Math.floor(A.t * 3) % 2) continue;
      drawSprite(A.ctx, ICON.skullSmall, xx, ty + 4, { outline: type === 'boss' });
      if (done) rect(xx - 2, ty + 5, 5, 1, R.M[3]);
      continue;
    }
    if (!done && !here) {
      if (e.choice) { rect(xx - 2, ty - 2, 5, 7, INK); glyph(['#.#', '#.#', '.#.', '.#.', '.#.'], xx, R.G[2]); continue; }
      if (e.surprise) { rect(xx - 2, ty - 2, 5, 7, INK); glyph(['##.', '..#', '.#.', '...', '.#.'], xx, R.V[3]); continue; }
      if (run?.mode === 'rift' && type !== 'fight') { rect(xx - 1, ty, 3, 3, TYPE_COL[type] || UI.panelEdge); continue; }
    }
    const col = here ? (Math.floor(A.t * 3) % 2 ? WHITE : TYPE_COL[run.type] || WHITE) : done ? (type === 'skip' ? UI.panelEdge : TYPE_COL[type] || R.M[3]) : UI.panelEdge;
    rect(xx - 1, ty, 3, 3, col);
    if (here) rect(xx - 2, ty - 1, 5, 5, WHITE), rect(xx - 1, ty, 3, 3, TYPE_COL[run.type] || WHITE);
  }
}

// HP row + action row. Returns nothing; registers shield/skill regions.
export function drawBottomPanel(handlers) {
  const { W, L, game: G, ctx } = A;
  const p = G.p, st = G.st, pr = G.profile;
  rect(0, L.PANEL, W, L.TABS - L.PANEL, UI.panel);
  rect(0, L.PANEL, W, 1, INK);
  rect(0, L.PANEL + 1, W, 1, UI.panelEdge);
  const pad = 4;
  // level badge + HP + XP
  {
    const y = L.HPROW;
    const lvT = FX.levelT > 0 && Math.floor(A.t * 10) % 2;
    const lb = FX.xpBump > 0.5 ? 1 : 0;
    rect(pad, y - 1 - lb, 21, 11, INK); rect(pad + 1, y - lb, 19, 9, lvT ? R.G[2] : R.B[1]); rect(pad + 1, y - lb, 19, 1, lvT ? R.G[3] : R.B[2]);
    text('LV' + pr.level, pad + 11, y + 1 - lb, WHITE, { align: 'center', outline: false });
    const bx = pad + 24, bw = W - bx - pad;
    // numbers tick toward their targets instead of jumping
    FX.hpShown = FX.hpShown == null ? p.hp : FX.hpShown + (p.hp - FX.hpShown) * 0.3;
    if (Math.abs(p.hp - FX.hpShown) < 0.5) FX.hpShown = p.hp;
    const frac = Math.max(0, Math.min(1, p.hp / st.maxHp));
    const low = frac < 0.3 && G.run && G.run.phase === 'fight';
    rect(bx - 1, y - 1, bw + 2, 11, p.frenzyT > 0 ? (Math.floor(A.t * 8) % 2 ? R.O[2] : R.O[1]) : INK);
    rect(bx, y, bw, 7, UI.hpBack);
    // trailing damage bar
    FX.hpTrail = FX.hpTrail == null ? frac : Math.max(frac, FX.hpTrail - 0.6 * (1 / 60));
    if (FX.hpTrail > frac) rect(bx, y, Math.round(bw * FX.hpTrail), 7, R.R[3]);
    const hpCol = p.poison > 0 ? R.T[2] : low && Math.floor(A.t * 4) % 2 ? R.R[3] : UI.hp;
    rect(bx, y, Math.round(bw * frac), 7, hpCol);
    rect(bx, y, Math.round(bw * frac), 1, p.poison > 0 ? R.T[3] : R.R[3]);
    if (p.barrier > 0) for (let i = 0; i < p.barrier; i++) rect(bx + bw - 6 - i * 6, y + 1, 5, 5, R.B[3]);
    if (FX.healSweep > 0) { const sx = Math.round(bx + bw * (1 - FX.healSweep)); alpha(0.7, () => { rect(sx - 3, y, 3, 7, WHITE); rect(sx - 8, y, 5, 7, R.M[3]); }); }
    text(`${fmt(Math.ceil(FX.hpShown))}/${fmt(st.maxHp)}`, bx + bw / 2, y, WHITE, { align: 'center' });
    const need = SCALE.xpToNext(pr.level), xf = Math.min(1, pr.xp / need);
    FX.xpShown = FX.xpShown == null || xf < FX.xpShown - 0.5 ? xf : FX.xpShown + (xf - FX.xpShown) * 0.15;
    rect(bx, y + 8, bw, 1, R.B[0]);
    rect(bx, y + 8, Math.round(bw * FX.xpShown), 1, FX.xpBump > 0.3 ? WHITE : UI.xp);
    A.xpPos = [bx + Math.round(bw * FX.xpShown), y + 8];
  }
  // action row: weapon | 4 skills | shield
  const y = L.ACT, s = 24, gap = 2;
  // locked by a curse / song / shock: dimmed slot with a red cross and the seconds left
  const lockMark = (x, w, t) => {
    if (!(t > 0)) return;
    alpha(0.7, () => rect(x + 1, y + 1, w - 2, s - 2, INK));
    const cx = x + w / 2;
    for (let i = -4; i <= 4; i++) { rect(cx + i - 1, y + 8 + i + 4, 2, 1, R.R[2]); rect(cx + i - 1, y + 8 - i + 4, 2, 1, R.R[2]); }
    text(String(Math.ceil(t)), cx, y + s - 9, R.R[3], { align: 'center' });
  };
  const slot = (x, w, top, fill = UI.panelHi, pressed = false) => {
    rect(x, y, w, s, INK); rect(x + 1, y + 1, w - 2, s - 2, fill);
    if (top) rect(x + 1, y + 1, w - 2, 1, top);
    if (pressed) rect(x + 1, y + 1, w - 2, 1, INK);
  };
  // weapon with cooldown
  {
    const w = st.weapon;
    const cdK = Math.max(0, Math.min(1, p.cdLeft / st.cd));
    const ready = cdK <= 0;
    slot(pad, s, w.fists ? null : RARITY[RARITIES[w.r].id], ready && G.run?.phase === 'fight' ? (Math.floor(A.t * 2) % 2 ? UI.panelHi : '#33294a') : UI.panelHi);
    if (w.fists) text('FIST', pad + s / 2, y + 9, R.S[3], { align: 'center', outline: false });
    else itemIcon(ctx, w, pad + s / 2, y + s / 2 + 7);
    if (!ready) { alpha(0.55, () => rect(pad + 1, y + 1, s - 2, Math.round((s - 2) * cdK), INK)); }
    rect(pad + 2, y + s - 4, s - 4, 2, R.B[0]);
    rect(pad + 2, y + s - 4, Math.round((s - 4) * (1 - cdK)), 2, ready ? R.B[3] : R.B[2]);
    if (st.off) { const ok = Math.max(0, Math.min(1, ((p.offReady || 0) - G.time) / st.off.cd)); rect(pad + 2, y + 2, s - 4, 2, R.O[0]); rect(pad + 2, y + 2, Math.round((s - 4) * (1 - ok)), 2, ok <= 0 ? R.O[3] : R.O[2]); } // off-hand (Dual Wield)
    region(pad, y, s, s, { onTap: handlers.weapon, button: true });
    lockMark(pad, s, p.lockWeapon);
  }
  let x = pad + s + 5;
  const slots = PLAYER.skillSlotLevels;
  for (let i = 0; i < 4; i++) {
    const id = pr.skills[i];
    const unlocked = pr.level >= slots[i];
    if (!unlocked) {
      slot(x, s, null, UI.panel);
      icon('lock', x + s / 2, y + 13, { outline: false });
      text(String(slots[i]), x + s / 2, y + 15, R.S[2], { align: 'center', outline: false });
      region(x, y, s, s, { onTap: () => A.sfx('deny'), button: true });
    } else if (!id) {
      slot(x, s, null, UI.panel);
      text('+', x + s / 2, y + 9, R.S[3], { align: 'center', outline: false });
      region(x, y, s, s, { onTap: handlers.emptySkill, button: true });
    } else {
      const cd = p.skillCd[i], max = C.skillCd(G, id);
      const ready = cd <= 0;
      const fresh = A.skillFlash?.[i] > A.t;
      slot(x, s, ready ? R.M[3] : RARITY.common, fresh ? R.G[1] : UI.panelHi);
      icon(id, x + s / 2, y + s / 2 + 5);
      if (!ready) {
        alpha(0.65, () => rect(x + 1, y + 1, s - 2, Math.round((s - 2) * Math.min(1, cd / max)), INK));
        text(String(Math.ceil(cd)), x + s / 2, y + 8, WHITE, { align: 'center' });
      }
      const ii = i;
      region(x, y, s, s, { onDown: () => handlers.skill(ii), button: true });
    }
    lockMark(x, s, p.lockSkills);
    x += s + gap;
  }
  x += 3;
  // shield (hold): charges as pips, recharge progress
  {
    const bw = W - pad - x;
    const held = p.holding;
    slot(x, bw, R.B[2], held ? R.B[1] : FX.shieldPulse > 0 ? R.B[2] : R.B[0], held);
    drawSprite(ctx, ICON.shield, x + bw / 2, y + s / 2 + 4 + (held ? 1 : 0));
    const n = st.maxCharges, pw = 4, tot = n * (pw + 2) - 2;
    for (let i = 0; i < n; i++) {
      const px = Math.round(x + bw / 2 - tot / 2 + i * (pw + 2));
      rect(px, y + s - 5, pw, 2, R.B[1]);
      if (i < p.charges) rect(px, y + s - 5, pw, 2, R.B[3]);
      else if (i === p.charges) rect(px, y + s - 5, Math.round(pw * p.rechargeT / 3), 2, R.B[2]);
    }
    lockMark(x, bw, p.lockBlock);
    region(x, y, bw, s, { onDown: handlers.shieldDown, onUp: handlers.shieldUp, button: true, shield: true });
  }
}

import { tabs } from './screens/registry.js';
export function drawTabs(onTab) {
  const { W, H, L } = A;
  rect(0, L.TABS, W, H - L.TABS, INK);
  const TABS = tabs();
  const tw = Math.floor(W / TABS.length), off = Math.floor((W - tw * TABS.length) / 2);
  TABS.forEach(({ id, label: name, icon: ic, lock, badge }, i) => {
    const locked = lock?.(), fresh = lock && !locked && !A.game.profile.meta?.tabsSeen?.[id]; // tab unlock flow (meta)
    const cx = Math.round(tw * (i + 0.5)) + off;
    const active = A.tab === id;
    const x0 = Math.round(cx - tw / 2);
    const pressed = A.pressed && A.pressed.x === x0 && A.pressed.y === L.TABS;
    if (active) { rect(x0 + 1, L.TABS, tw - 2, 24, UI.panelHi); rect(x0 + 1, L.TABS, tw - 2, 1, R.G[2]); }
    if (pressed) rect(x0 + 1, L.TABS + 1, tw - 2, 23, UI.panelEdge);
    // icons sit in a fixed box (top 4..13) so they never touch the highlight line or the label
    if (fresh && Math.floor(A.t * 3) % 2) { rect(x0 + 1, L.TABS, tw - 2, 2, R.G[3]); }
    drawSprite(A.ctx, ICON[locked ? 'lock' : ic], cx, L.TABS + 13 + (pressed ? 1 : 0), { outline: false });
    text(name, cx, L.TABS + 16 + (pressed ? 1 : 0), active ? WHITE : locked ? UI.panelEdge : fresh ? R.G[3] : R.S[2], { align: 'center', outline: false });
    if (id === 'gear') {
      A.gearTabPos = [cx, L.TABS + 8];
      const newCount = A.game.profile.items.filter(it => it.isNew).length;
      if ((newCount || badge?.()) && A.tab !== 'gear') {
        const bx = cx + 6, by = L.TABS + 2;
        rect(bx - 1, by - 1, 7, 9, INK); rect(bx, by, 5, 7, Math.floor(A.t * 2) % 2 ? R.R[2] : R.R[1]);
        rect(bx + 2, by + 1, 1, 3, WHITE); rect(bx + 2, by + 5, 1, 1, WHITE);
      }
    }
    else if (!locked && A.tab !== id && badge?.()) { const bx = cx + 6, by = L.TABS + 2; rect(bx - 1, by - 1, 7, 9, INK); rect(bx, by, 5, 7, Math.floor(A.t * 2) % 2 ? R.R[2] : R.R[1]); rect(bx + 2, by + 1, 1, 3, WHITE); rect(bx + 2, by + 5, 1, 1, WHITE); }
    region(x0, L.TABS, tw, H - L.TABS, { onTap: () => { if (locked) { A.sfx('deny'); A.toast({ icon: 'lock', text: locked, pri: 2 }); return; } if (fresh) A.game.profile.meta.tabsSeen[id] = 1; onTab(id); }, button: true });
  });
}
