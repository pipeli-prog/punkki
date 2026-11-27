// Journal modal (opened from the Gear tab): TROPHIES (achievements, one-tap claim), BEASTS (bestiary with
// portraits from each enemy's sprite, ??? silhouettes, biome sections), BOOK (compendium: weapons, charms,
// skills, sets, mods) and STATS (player stats page). Content from the registries, so new packs appear by themselves.
import { registerModal } from './registry.js';
import { ENEMY, ICON, SET_ICON } from '../../art/sprites.js';
import { compile, tintOf, drawSprite } from '../../gfx/sprite.js';
import { ENEMIES } from '../../data/enemies.js';
import { BIOMES } from '../../data/biomes.js';
import { SETS, SET_SLOTS } from '../../data/sets.js';
import { SKILLS } from '../../data/skills.js';
import { RARITIES, WEAPONS, CHARMS, MODS, TIERS } from '../../data/items.js';
import { BOON_BY_ID } from '../../data/boons.js';
import { PLAYER, SCALE } from '../../data/balance.js';
import { A, rect, text, icon, region, alpha, panel, button, fitText, textBox, wrap, clamp } from '../kit.js';
import { R, INK, WHITE, UI, fmt, subTabs, bar, scrollList, rc } from '../meta/ui.js';
import { ACH, CATS, stageOf, claimed, claimable, claim, claimAll, claimableCount, beastList, isBoss } from '../../meta/achievements.js';
import { WEAPON_SKINS, CHARM_ICONS, CANDIES, CANDY_CAP, bestD } from '../../meta/data.js';
import { grant } from '../../meta/state.js';
import { skillTier, noteItem } from '../../meta/effects.js';
import { makeItem } from '../../sim/loot.js';
import { sparks, floater, drawMiniFx } from '../meta/minifx.js';
import { reveal } from '../meta/reveal.js';

export const J = { page: 'trophy', beast: 'enemies', sel: null, scroll: {} };
export function openJournal(page) { if (page) J.page = page; J.sel = null; A.modal = 'journal'; A.sfx('ui'); }
const sc = k => (J.scroll[k] ||= { scroll: 0 });
const pct = (v, d = 0) => (v * 100).toFixed(d).replace(/\.0+$/, '') + '%';

function draw() {
  const { W, L } = A, pr = A.game.profile;
  const k = Math.min(1, (A.t - (A.modalT || 0)) / 0.18), e = 1 - (1 - k) ** 3;
  alpha(0.85 * e, () => rect(0, 0, W, A.H, INK));
  region(0, 0, W, A.H, { onTap: () => {} });
  const y0 = L.FIELD + Math.round((1 - e) * 20), x = 2, w = W - 4, h = L.TABS - y0 - 2;
  panel(x, y0, w, h, { fill: UI.panel, top: R.G[2] });
  const nClaim = claimableCount(pr);
  subTabs([['trophy', 'GOALS', nClaim > 0], ['beasts', 'BEAST', beastPageReady(pr)], ['book', 'BOOK'], ['stats', 'STATS']], J.page, y0 + 3, id => { J.page = id; J.sel = null; }, { x0: 4 });
  const top = y0 + 18, bottom = y0 + h - 18;
  if (J.page === 'trophy') drawTrophies(top, bottom);
  else if (J.page === 'beasts') drawBeasts(top, bottom);
  else if (J.page === 'book') drawBook(top, bottom);
  else drawStats(top, bottom);
  button(x + 3, y0 + h - 16, w - 6, 13, 'CLOSE', () => { A.modal = null; }, { variant: 'dim' });
  drawMiniFx();
}

// ---------- trophies ----------
function drawTrophies(top, bottom) {
  const { W } = A, G = A.game, pr = G.profile;
  const n = claimableCount(pr);
  const done = ACH.reduce((s, a) => s + claimed(pr, a), 0), all = ACH.reduce((s, a) => s + a.stages.length, 0);
  text(`${done}/${all}`, 6, top + 2, R.S[3], { outline: false });
  button(W - 70, top, 64, 12, n ? `CLAIM ${n}` : 'ALL DONE', () => {
    const r = claimAll(G);
    if (!r.n) return A.sfx('deny');
    A.sfx('claim'); sparks(W - 38, top + 6, [R.B[3], WHITE, R.G[3]], 40, 90); floater(W - 38, top - 2, `+${r.gems} GEMS`, R.B[3]);
  }, { variant: n ? 'gold' : 'dim', disabled: !n });
  // rows: category headers + series cards
  const rows = [];
  CATS.forEach((c, ci) => { rows.push({ head: c }); ACH.filter(a => a.cat === ci).sort((a, b) => claimable(pr, b) - claimable(pr, a)).forEach(a => rows.push({ a })); });
  scrollList(sc('trophy'), rows.length, 2, top + 15, W - 4, bottom, 30, (i, y) => {
    const r = rows[i];
    if (r.head) { text(r.head, 6, y + 18, R.G[3], { outline: false }); rect(6 + r.head.length * 6 + 4, y + 21, W - 20 - r.head.length * 6, 1, UI.panelEdge); return; }
    const a = r.a, c = claimed(pr, a), st = stageOf(a, Math.min(c, a.stages.length - 1), pr), maxed = c >= a.stages.length;
    const can = claimable(pr, a), hidden = a.hidden && !can && !c;
    panel(4, y + 1, W - 8, 28, { fill: can ? '#3a2e18' : UI.panelHi, top: can ? R.G[3] : maxed ? R.M[2] : null });
    alpha(hidden ? 0.3 : 1, () => icon(a.icon, 14, y + 18, {}));
    text(fitText(hidden ? '???' : st.name.toUpperCase(), W - 70), 26, y + 5, can ? R.G[3] : maxed ? R.M[3] : WHITE, { outline: false });
    for (let s = 0; s < a.stages.length; s++) { const sx = W - 12 - (a.stages.length - 1 - s) * 7; rect(sx, y + 5, 5, 5, INK); rect(sx + 1, y + 6, 3, 3, s < c ? R.G[3] : UI.panelEdge); }
    if (maxed) { text('COMPLETE', 26, y + 15, R.M[3], { outline: false }); return; }
    if (hidden) { text('A SECRET...', 26, y + 15, R.S[2], { outline: false }); return; }
    const goal = st.goal;
    bar(26, y + 15, W - 86, 11, st.prog / goal, can ? R.G[2] : R.B[1]);
    text(fitText(`${fmt(st.prog)}/${fmt(goal)}${st.what ? ' ' + st.what.toUpperCase() : ''}`, W - 92), 26 + (W - 86) / 2, y + 17, WHITE, { align: 'center' });
    if (can) {
      const pulse = Math.floor(A.t * 3) % 2;
      button(W - 56, y + 13, 48, 13, `+${st.gems}`, () => {
        const g = claim(G, a.id);
        if (!g) return;
        A.sfx('claim'); sparks(W - 31, y + 19, [R.B[3], WHITE, R.G[3]], 24, 70); floater(W - 31, y + 10, `+${g} GEMS`, R.B[3]);
      }, { variant: pulse ? 'gold' : 'green', iconName: 'gem' });
    } else { icon('gem', W - 40, y + 25, { outline: false }); text(`+${st.gems}`, W - 34, y + 18, R.B[3], { outline: false }); }
  }, null);
}

// ---------- bestiary ----------
const biomeOf = id => { for (const [n, b] of Object.entries(BIOMES)) if (b.boss === id || b.mini === id || b.pool?.some(p => p[0] === id) || b.elites?.includes(id)) return +n; return 99; };
const isSpecialDef = d => d.special || d.secret;
function beastGroups(kind) {
  const list = kind === 'special'
    ? Object.entries(ENEMIES).filter(([id, d]) => d.special || d.secret || id === 'goldgoblin')
    : beastList().filter(([, d]) => !isSpecialDef(d) && (kind === 'bosses' ? isBoss(d) : !isBoss(d)));
  const groups = {};
  for (const [id, d] of list) (groups[biomeOf(id)] ||= []).push([id, d]);
  return Object.entries(groups).sort((a, b) => a[0] - b[0]);
}
function beastPageReady(pr) {
  for (const [n, list] of beastGroups('enemies')) if (n < 99 && !pr.seen.pages?.[n] && list.every(([id]) => pr.bestiary[id] > 0)) return true;
  return false;
}
// portraits: the enemy's own sprite, scaled to fit, or a dark silhouette when undiscovered
const portraitCache = new Map();
function portrait(def, id, cx, bottom, box, known) {
  const rows = ENEMY[def.sprite] || ENEMY[id] || ICON[def.sprite];
  if (!rows) { text('?', cx, bottom - 10, R.S[2], { align: 'center' }); return; }
  const c = known ? compile(rows) : tintOf(rows, '#241d33');
  const k = box / Math.max(c.width, c.height);
  const s = k >= 2 ? 2 : k >= 1 ? 1 : k >= 0.5 ? 0.5 : k >= 0.34 ? 0.34 : 0.25;
  const w = Math.round(c.width * s), h = Math.round(c.height * s);
  A.ctx.imageSmoothingEnabled = false;
  A.ctx.drawImage(c, Math.round(cx - w / 2), Math.round(bottom - h), w, h);
}
function drawBeasts(top, bottom) {
  const { W } = A, G = A.game, pr = G.profile;
  subTabs([['enemies', 'ENEMIES'], ['bosses', 'BOSSES'], ['special', 'SPECIAL']], J.beast, top, id => { J.beast = id; J.sel = null; }, { x0: 6 });
  top += 15;
  const groups = beastGroups(J.beast);
  const cols = 4, cw = Math.floor((W - 12) / cols), chh = 40;
  const rows = [];
  for (const [n, list] of groups) {
    rows.push({ head: +n, list });
    for (let i = 0; i < list.length; i += cols) rows.push({ cells: list.slice(i, i + cols) });
  }
  const tot = groups.reduce((s, [, l]) => s + l.length, 0), seen = groups.reduce((s, [, l]) => s + l.filter(([id]) => pr.bestiary[id] > 0).length, 0);
  text(`${seen}/${tot}`, W - 8, top - 1, R.S[3], { align: 'right', outline: false });
  const rowH = i => (rows[i]?.head != null ? 14 : chh);
  // variable heights: map to fixed 14-px units for the scroll list
  const units = []; rows.forEach((r, i) => { const n = r.head != null ? 1 : 3; for (let k = 0; k < n; k++) units.push([i, k]); });
  scrollList(sc('beast' + J.beast), units.length, 4, top + 8, W - 8, bottom, 14, (u, y) => {
    const [i, k] = units[u];
    if (k) return;
    const r = rows[i];
    if (r.head != null) {
      const b = BIOMES[r.head];
      const name = r.head === 99 ? (J.beast === 'special' ? 'SECRETS' : 'RIFTS AND ABYSS') : `${r.head}. ${(b?.name || 'BIOME').toUpperCase()}`;
      const done = r.list.every(([id]) => pr.bestiary[id] > 0);
      text(fitText(name, W - 60), 8, y + 4, done ? R.G[3] : R.T[3], { outline: false });
      if (r.head < 99) text(`ROOM ${(r.head - 1) * 12 + 1}+`, W - 10, y + 4, R.S[2], { align: 'right', outline: false });
      if (done && r.head < 99 && J.beast === 'enemies' && !pr.seen.pages?.[r.head]) {
        button(W - 66, y + 1, 34, 11, 'CLAIM', () => claimPage(r.head), { variant: 'gold' });
      }
      return;
    }
    r.cells.forEach(([id, d], c) => {
      const x = 6 + c * cw, known = pr.bestiary[id] > 0, sel = J.sel === id;
      rect(x, y + 1, cw - 2, chh - 2, INK); rect(x + 1, y + 2, cw - 4, chh - 4, sel ? UI.panelEdge : known ? UI.panelHi : UI.panel);
      if (isBoss(d)) rect(x + 1, y + 2, cw - 4, 1, d.boss ? R.R[2] : R.O[2]);
      portrait(d, id, x + cw / 2 - 1, y + chh - 11, Math.min(cw - 6, chh - 14), known);
      text(known ? fmt(pr.bestiary[id]) : '???', x + cw / 2 - 1, y + chh - 10, known ? WHITE : R.S[2], { align: 'center', outline: false });
    });
  }, (u, px) => {
    const r = rows[units[u][0]];
    if (!r.cells) return;
    const c = Math.floor((px - 6) / cw), cell = r.cells[c];
    if (cell) { J.sel = J.sel === cell[0] ? null : cell[0]; A.sfx('ui'); }
  });
  if (J.sel) beastCard(J.sel, bottom);
}
function claimPage(n) {
  const G = A.game, pr = G.profile;
  pr.seen.pages ||= {};
  if (pr.seen.pages[n]) return;
  pr.seen.pages[n] = 1;
  const it = makeItem(pr, G.rng, { slot: 'charm', r: Math.min(4, 1 + Math.floor(n / 2)), L: bestD(pr) });
  pr.items.push(it); noteItem(pr, it); // straight to the bag (never auto-salvaged)
  grant(G, 'gems', 3, 'bestiary');
  A.sfx('epic');
  reveal('card', { title: `BIOME ${n} PAGE COMPLETE`, item: it, col: R.G[3], confetti: true, lines: [['REWARD', '', 'CHARM + 3 GEMS']] });
}
function beastCard(id, bottom) {
  const { W } = A, pr = A.game.profile, d = ENEMIES[id], known = pr.bestiary[id] > 0;
  const h = 56, y = bottom - h - 2;
  panel(6, y, W - 12, h, { fill: UI.panelHi, top: known ? R.G[3] : UI.panelEdge });
  region(6, y, W - 12, h, { onTap: () => { J.sel = null; } });
  portrait(d, id, 26, y + h - 8, 34, known);
  text(fitText(known ? d.name.toUpperCase() : '???', W - 60), 48, y + 5, known ? WHITE : R.S[3], { outline: false });
  const tag = d.boss ? 'BOSS' : d.mini ? 'MINI-BOSS' : d.flying ? 'FLYING' : d.object ? 'SPECIAL' : 'ENEMY';
  text(`${tag}  KILLS ${fmt(pr.bestiary[id] || 0)}`, 48, y + 14, R.S[3], { outline: false });
  textBox(known ? (d.tip || d.title || '').toUpperCase() : '???', 48, y + 24, W - 60, h - 28, R.G[3], { maxLines: 3 });
}

// ---------- compendium + charm book ----------
function drawBook(top, bottom) {
  const { W } = A, pr = A.game.profile, seen = pr.seen;
  const rows = [];
  const types = Object.keys(WEAPONS).filter(t => !WEAPONS[t].unique);
  rows.push({ head: 'WEAPONS', n: `${types.filter(t => seen.w[t]).length}/${types.length}` });
  for (const t of types) rows.push({ weapon: t });
  const uniques = Object.keys(WEAPONS).filter(t => WEAPONS[t].unique);
  if (uniques.length) { rows.push({ head: 'UNIQUES', n: `${uniques.filter(t => seen.w[t]).length}/${uniques.length}` }); for (let i = 0; i < uniques.length; i += 6) rows.push({ tiles: uniques.slice(i, i + 6).map(t => ({ kind: 'w', id: t })) }); }
  const charms = Object.keys(CHARMS);
  rows.push({ head: 'CHARM BOOK', n: `${charms.filter(c => seen.c[c]).length}/${charms.length}` });
  for (const c of charms) rows.push({ charm: c });
  const sk = Object.keys(SKILLS);
  rows.push({ head: 'SKILLS', n: `${sk.filter(s => seen.sk[s] || pr.level >= SKILLS[s].unlock).length}/${sk.length}` });
  for (let i = 0; i < sk.length; i += 6) rows.push({ tiles: sk.slice(i, i + 6).map(s => ({ kind: 's', id: s })) });
  const sets = Object.keys(SETS);
  rows.push({ head: 'SET PIECES', n: `${Object.keys(seen.s).length}/${sets.length * 4}` });
  for (const s of sets) rows.push({ set: s });
  const mods = Object.keys(MODS);
  rows.push({ head: 'MODS', n: `${mods.filter(m => seen.m[m]).length}/${mods.length}` });
  for (const m of mods) rows.push({ mod: m });
  scrollList(sc('book'), rows.length, 2, top, W - 4, bottom, 20, (i, y) => {
    const r = rows[i];
    if (r.head) { text(r.head, 6, y + 9, R.G[3], { outline: false }); text(r.n, W - 10, y + 9, R.S[3], { align: 'right', outline: false }); rect(6, y + 18, W - 14, 1, UI.panelEdge); return; }
    if (r.weapon) {
      const best = seen.w[r.weapon] || 0;
      for (let k = 0; k < 7; k++) {
        const x = 6 + k * 21, have = best > k;
        rect(x, y + 1, 20, 18, INK); rect(x + 1, y + 2, 18, 16, have ? UI.panelHi : UI.panel); rect(x + 1, y + 2, 18, 1, have ? rc(k) : UI.panelEdge);
        if (have) icon(r.weapon, x + 10, y + 16); else alpha(0.5, () => A.ctx.drawImage(tintOf(ICON[r.weapon] || ICON.sword, '#241d33'), x + 3, y + 5));
      }
      return;
    }
    if (r.charm) {
      const best = seen.c[r.charm] || 0, c = CHARMS[r.charm];
      rect(6, y + 1, W - 14, 18, best ? UI.panelHi : UI.panel);
      const ic = ICON[CHARM_ICONS[r.charm]] ? CHARM_ICONS[r.charm] : 'charm';
      if (best) icon(ic, 15, y + 15); else A.ctx.drawImage(tintOf(ICON[ic], '#241d33'), 10, y + 5);
      text(best ? c.name.toUpperCase() : '???', 26, y + 3, best ? rc(best - 1) : R.S[2], { outline: false });
      text(fitText(best ? c.desc(c.v[best - 1]).toUpperCase() : 'NOT FOUND YET', W - 36), 26, y + 11, best ? R.S[3] : R.S[2], { outline: false });
      return;
    }
    if (r.tiles) {
      r.tiles.forEach((tl, k) => {
        const x = 6 + k * 25;
        const have = tl.kind === 's' ? (seen.sk[tl.id] || pr.level >= SKILLS[tl.id].unlock) : seen.w[tl.id];
        rect(x, y + 1, 23, 18, INK); rect(x + 1, y + 2, 21, 16, have ? UI.panelHi : UI.panel);
        if (tl.kind === 's' && have) { const T = skillTier(pr, tl.id); rect(x + 1, y + 2, 21, 1, rc(T)); }
        if (have) icon(tl.id, x + 12, y + 16); else if (ICON[tl.id]) A.ctx.drawImage(tintOf(ICON[tl.id], '#241d33'), x + 12 - Math.floor(ICON[tl.id][0].length / 2) - 1, y + 5);
        region(x, y + 1, 23, 18, { onTap: () => { if (!have) return A.sfx('deny'); const s = tl.kind === 's' ? SKILLS[tl.id] : WEAPONS[tl.id]; A.toast({ icon: tl.id, text: `${s.name.toUpperCase()}: ${(s.desc || s.trait || '').toUpperCase()}`, pri: 1 }); }, button: true });
      });
      return;
    }
    if (r.set) {
      const set = SETS[r.set];
      text(fitText(set.name.toUpperCase(), 80), 6, y + 7, R[set.ramp || 'V'][3], { outline: false });
      SET_SLOTS.forEach((slot, k) => {
        const x = W - 80 + k * 18, have = seen.s[r.set + ':' + slot], ic = SET_ICON[r.set]?.[slot] || slot;
        rect(x, y + 1, 17, 18, INK); rect(x + 1, y + 2, 15, 16, have ? UI.panelHi : UI.panel);
        if (have) icon(ic, x + 8, y + 16); else if (ICON[ic]) A.ctx.drawImage(tintOf(ICON[ic], '#241d33'), x + 8 - Math.floor(ICON[ic][0].length / 2) - 1, y + 5);
      });
      return;
    }
    if (r.mod) {
      const m = MODS[r.mod], t = seen.m[r.mod] || 0;
      text(t ? `${m.name.toUpperCase()} ${TIERS[t - 1]}` : '???', 6, y + 3, t ? (m.kind === 'weapon' ? R.O[3] : R.B[3]) : R.S[2], { outline: false });
      text(m.kind === 'weapon' ? 'WEAPON' : 'ARMOR', W - 10, y + 3, R.S[2], { align: 'right', outline: false });
      text(fitText(t ? m.desc(m.v[t - 1]).toUpperCase() : 'NOT FOUND YET', W - 16), 6, y + 11, R.S[3], { outline: false });
    }
  }, null);
}

// ---------- player stats page ----------
function drawStats(top, bottom) {
  const { W } = A, G = A.game, pr = G.profile, st = G.st;
  const rows = [];
  const H = s => rows.push({ head: s });
  const V = (k, v, c = WHITE) => rows.push({ k, v: String(v), c });
  H('HERO');
  V('LEVEL', `${pr.level}/${PLAYER.maxLevel}`, R.B[3]);
  V('DAMAGE (D)', fmt(st.D), R.O[3]);
  V('WEAPON', `${st.wt.name.toUpperCase()} ${st.cd.toFixed(2)}S`);
  if (st.off) V('OFF-HAND', `${fmt(st.off.D)} / ${st.off.cd.toFixed(2)}S`, R.O[3]);
  V('MAX HP', fmt(st.maxHp), R.R[3]);
  V('CRIT', `${pct(st.critChance)} X${st.critMult.toFixed(2)}`);
  V('ARMOR', pct(st.drTotal)); V('DODGE', pct(st.dodge));
  V('CHARGES', st.maxCharges, R.B[3]);
  V('SKILL CD', `-${pct(1 - st.skillCdMult)}`);
  V('GOLD / XP', `+${pct(st.goldPct)} / +${pct(st.xpPct)}`, R.G[3]);
  V('LUCK', `+${pct(st.luck)}`, R.M[3]);
  if (st.discount) V('SHOP DISCOUNT', pct(st.discount), R.G[3]);
  H('PERMANENT');
  V('ALTAR DMG', `+${pct(pr.sacrifice.dmg, 1)}`, R.O[3]);
  V('ALTAR HP', `+${pct(pr.sacrifice.hp, 1)}`, R.R[3]);
  for (const [k, c] of Object.entries(CANDIES)) rows.push({ candy: k, c });
  const boons = Object.entries(G.run?.boons || {});
  if (boons.length) H('BOONS');
  for (const [id, n] of boons) { const b = BOON_BY_ID[id]; if (b) V(b.name.toUpperCase() + (n > 1 ? ' X' + n : ''), b.desc.toUpperCase(), rc(b.r)); }
  H('RECORDS');
  const s = pr.stats;
  V('DEEPEST ROOM', bestD(pr)); V('RUNS', fmt(s.runs)); V('KILLS', fmt(s.kills)); V('BOSSES', fmt(s.bosses)); V('PARRIES', fmt(s.parries));
  V('DEATHS', fmt(s.deaths)); V('GOLD EARNED', fmt(pr.track?.goldEarned || 0), R.G[3]); V('ITEMS FOUND', fmt(pr.track?.items || 0)); V('CHESTS', fmt(pr.track?.chests || 0));
  scrollList(sc('stats'), rows.length, 2, top, W - 4, bottom, 11, (i, y) => {
    const r = rows[i];
    if (r.head) { text(fitText(r.head, W - 14), 6, y + 3, R.G[3], { outline: false }); return; }
    if (r.candy) {
      const n = pr.candy[r.candy] || 0;
      icon('candy_' + r.candy, 10, y + 9, { outline: false });
      text(r.c.name.toUpperCase(), 18, y + 2, WHITE, { outline: false });
      bar(W - 74, y + 2, 40, 6, n / CANDY_CAP, R[r.c.col][3]);
      text(`+${n}%`, W - 8, y + 2, n >= CANDY_CAP ? R.G[3] : WHITE, { align: 'right', outline: false });
      return;
    }
    text(fitText(r.k, 70), 6, y + 2, R.S[3], { outline: false });
    text(fitText(r.v, W - 84), W - 8, y + 2, r.c, { align: 'right', outline: false });
  }, null);
}

registerModal('journal', { draw });
