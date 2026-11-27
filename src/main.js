// Boot: canvas sizing (integer device-pixel scale, ~165 px wide), fixed 60 Hz sim loop, multi-touch input,
// save/autosave, pause when hidden, service worker. ?demo=<scene> builds a scene for screenshots.
import './content/view.js'; // all content packs (sim + view registrations) before anything else runs
import { INK } from './gfx/palette.js';
import { Game, newProfile, DT } from './sim/game.js';
import * as C from './sim/combat.js';
import { makeItem } from './sim/loot.js';
import { A, computeLayout, findRegion, region } from './ui/kit.js';
import { FX, onEvent, updateFx, timeScale } from './ui/fx.js';
import { toast, updateToasts, drawToasts } from './ui/toast.js';
import { drawHudStrip, drawBottomPanel, drawTabs } from './ui/hud.js';
import { drawFight, onFightEvent, fieldTap, view, drawTitleTips } from './ui/fight.js';
import { drawGear, gear } from './ui/gear.js';
import './ui/screens/index.js';
import { checkHints } from './ui/hints.js';
import './ui/soak.js'; // ?demo=soak: randomized autoplay soak test (tools/soak.sh)
import { SCREENS, MODALS } from './ui/screens/registry.js';
import { initAudio, sfx, setSound, setMusic, pauseAudio } from './audio.js';
import { loadProfile, saveProfile, loadSettings, saveSettings, exportCode, importCode, wipe } from './save.js';
import { makeBackground } from './gfx/bg.js';

const VERSION = '1.1.0';
const params = new URLSearchParams(location.search);
const DEMO = params.get('demo');
const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d', { alpha: false });
A.ctx = ctx;
A.version = (self.PUNKKI_BUILD || VERSION);
A.sfx = n => sfx(n);
A.toast = t => toast(t);
A.settings = DEMO ? { shake: true, sound: false } : loadSettings();
setSound(A.settings.sound);

// ---------- safe areas: probe element with env() padding ----------
const probe = document.createElement('div');
probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)';
document.body.appendChild(probe);
function readSafe() {
  const cs = getComputedStyle(probe);
  return {
    top: params.has('st') ? +params.get('st') : parseFloat(cs.paddingTop) || 0,
    bottom: params.has('sb') ? +params.get('sb') : parseFloat(cs.paddingBottom) || 0,
  };
}

// Visible viewport. On some iPhone Home Screen apps iOS does not render the strip below innerHeight (the
// home-indicator zone), so the game ends exactly where the visible area ends: canvas = the largest honest
// *visible* height (innerHeight / visualViewport.height, never screen.height). When that strip is already cut
// away (standalone and shorter than the screen) the tab bar sits right on the bottom edge (safe bottom 0);
// otherwise (Safari tab, full-height standalone) env(safe-area-inset-bottom) keeps it above the home bar.
const STANDALONE = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
function viewport() {
  const de = document.documentElement, vv = window.visualViewport;
  const w = Math.max(innerWidth, de.clientWidth || 0, vv ? Math.round(vv.width) : 0);
  const h = Math.max(innerHeight, vv ? Math.round(vv.height) : 0);
  return [w, h];
}
function bottomCut(h) {
  if (!STANDALONE || !screen.height) return false;
  const portrait = innerHeight >= innerWidth;
  const full = portrait ? Math.max(screen.height, screen.width) : Math.min(screen.height, screen.width);
  return h < full - 1;
}

// The canvas is rendered at DEVICE resolution (W*scale x H*scale) with ctx scaled by `scale`, so every
// game-pixel drawing stays identical while enemies/bosses can be drawn at an extra, device-exact factor
// (A.ek = round(scale*1.25)/scale: 1.25 at scale 8, each sprite pixel = 10 device px).
function resize() {
  const [iw, ih] = viewport();
  let vw = +(params.get('vw') || iw), vh = +(params.get('vh') || ih);
  if (vw / vh > 0.62) vw = Math.round(vh * 0.46); // desktop: phone-shaped column
  const dpr = +(params.get('dpr') || devicePixelRatio || 1);
  const devW = Math.round(vw * dpr), devH = Math.round(vh * dpr);
  const scale = Math.max(1, Math.round(devW / 165));
  // canvas: ceil (may overhang < 1 game px, clipped, never a gap); layout: floor, so the tab bar never
  // lands in that clipped sliver
  const W = Math.ceil(devW / scale), H = Math.ceil(devH / scale), Hvis = Math.floor(devH / scale);
  canvas.width = W * scale; canvas.height = H * scale;
  canvas.style.width = (W * scale / dpr) + 'px';
  canvas.style.height = (H * scale / dpr) + 'px';
  if (params.has('vw')) { canvas.style.left = '0'; canvas.style.transform = 'none'; }
  A.W = W; A.H = H; A.ptW = vw; A.scale = scale;
  A.ek = Math.round(scale * 1.25) / scale;
  const safe = readSafe();
  const sb = !params.has('sb') && bottomCut(ih) ? 0 : safe.bottom;
  A.safeTopPt = safe.top;
  A.L = computeLayout(W, Hvis, Math.round(safe.top * W / vw), Math.round(sb * W / vw));
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.imageSmoothingEnabled = false;
  // exposed for tests: the canvas must cover the whole viewport (bottom >= viewport height)
  const rc = canvas.getBoundingClientRect();
  document.body.dataset.fit = `${Math.round(rc.width)}x${Math.round(rc.height)} in ${iw}x${ih}${sb ? '' : ' cut'}`;
  view.bgKey = '';
  bgCache = null;
}
let bgCache = null;
function menuBg() { return bgCache ||= makeBackground(Math.max(1, A.game?.profile.best.biome || 1), A.W, A.L, 99); }

// ---------- game + save ----------
function boot(profile) {
  A.game = new Game(profile, DEMO ? 12345 : Date.now());
  if (A.game.profile.run && !DEMO) {
    A.game.startRun(A.game.profile.run);
    toast({ icon: 'scroll', text: `RESUMED ROOM ${A.game.run.room}`, pri: 1 });
  }
}
let saveT = 0;
A.save = () => { if (!DEMO) saveProfile(A.game.profile); saveT = 0; };

// ---------- tabs / modal ----------
A.setTab = id => {
  if (A.tab === id) return;
  C.shieldUp(A.game);
  shieldPtrs.clear();
  A.tab = id; gear.sel = null;
  if (id === 'gear') FX.gearBadge = 0;
  sfx('ui');
};
const settingsActions = A.settingsActions = {
  set(k, v) { A.settings[k] = v; saveSettings(A.settings); setSound(A.settings.sound); sfx('ui'); },
  close() { A.modal = null; sfx('ui'); },
  async exportSave() {
    A.save();
    const code = exportCode(A.game.profile);
    try { await navigator.clipboard.writeText(code); toast({ icon: 'scroll', text: 'SAVE CODE COPIED', pri: 3 }); }
    catch { prompt('Copy your save code:', code); }
  },
  importSave() {
    const code = prompt('Paste a Punkki save code:');
    if (!code) return;
    try {
      const p = importCode(code);
      saveProfile(p); boot(p); A.modal = null;
      toast({ icon: 'scroll', text: 'SAVE IMPORTED', pri: 4 });
    } catch { toast({ icon: 'skull', text: 'INVALID SAVE CODE', pri: 4 }); sfx('deny'); }
  },
  reset() {
    if (!(A.resetArmed && A.t - A.resetArmed < 3)) { A.resetArmed = A.t; sfx('ui'); return; }
    A.resetArmed = 0;
    if (!confirm('Delete your Punkki save? This cannot be undone.')) return;
    wipe(); boot(newProfile()); A.modal = null; A.tab = 'fight';
    toast({ icon: 'skull', text: 'SAVE WIPED', pri: 4 });
  },
};

// ---------- input (multi-touch) ----------
const pointers = new Map(), shieldPtrs = new Set();
function toGame(e) {
  const r = canvas.getBoundingClientRect();
  return [(e.clientX - r.left) / r.width * A.W, (e.clientY - r.top) / r.height * A.H];
}
const hud = {
  shieldDown: () => { C.shieldDown(A.game); },
  shieldUp: () => { },
  skill: i => { if (C.useSkill(A.game, i)) { (A.skillFlash ||= [])[i] = A.t + 0.15; } else sfx('deny'); },
  weapon: () => { if (A.game.run && A.game.run.phase === 'fight') return; A.setTab('gear'); gear.sub = 'items'; const w = A.game.profile.equip.weapon; if (w) gear.sel = w; },
  emptySkill: () => { A.setTab('gear'); gear.sub = 'skills'; },
};
// iOS only lets audio start inside some gesture events: try all of them (initAudio is cheap after the first).
for (const ev of ['touchend', 'click']) addEventListener(ev, () => initAudio(), { passive: true });
canvas.addEventListener('pointerdown', e => {
  e.preventDefault();
  initAudio();
  const [x, y] = toGame(e);
  const r = findRegion(x, y);
  const ptr = { x0: x, y0: y, x, y, region: r, dragged: false };
  pointers.set(e.pointerId, ptr);
  // tap anywhere during a door/descend transition skips to the arrival
  if (A.tab === 'fight' && !A.modal && A.game.run?.phase === 'walk' && y < A.L.PANEL) { A.game.skipWalk(); ptr.handled = true; return; }
  try { canvas.setPointerCapture(e.pointerId); } catch { /* ignore */ }
  if (r?.shield) { shieldPtrs.add(e.pointerId); r.onDown(x, y); ptr.shield = true; }
  else if (r?.onDown) { r.onDown(x, y); ptr.handled = true; }
  else if (!r && A.tab === 'fight' && !A.modal && y > A.L.FIELD && y < A.L.PANEL) { fieldTap(x, y); ptr.handled = true; }
  if (r?.button) A.pressed = { x: r.x, y: r.y };
}, { passive: false });
canvas.addEventListener('pointermove', e => {
  const ptr = pointers.get(e.pointerId);
  if (!ptr) return;
  const [x, y] = toGame(e);
  if (Math.abs(y - ptr.y0) > 4 || Math.abs(x - ptr.x0) > 4) { ptr.dragged = true; A.pressed = null; }
  if (ptr.dragged && ptr.region?.onDrag) ptr.region.onDrag(y - ptr.y);
  ptr.x = x; ptr.y = y;
});
function endPointer(e, cancel) {
  const ptr = pointers.get(e.pointerId);
  pointers.delete(e.pointerId);
  A.pressed = null;
  if (!ptr) return;
  ptr.region?.onRelease?.();
  if (ptr.shield) { shieldPtrs.delete(e.pointerId); if (!shieldPtrs.size) C.shieldUp(A.game); return; }
  const r = ptr.region;
  if (cancel || ptr.handled || ptr.dragged || !r?.onTap) return;
  const [x, y] = toGame(e);
  if (x >= r.x - 4 && x < r.x + r.w + 4 && y >= r.y - 4 && y < r.y + r.h + 4) r.onTap(x, y);
}
canvas.addEventListener('pointerup', e => endPointer(e, false));
canvas.addEventListener('pointercancel', e => endPointer(e, true));
document.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('gesturestart', e => e.preventDefault());

// ---------- pause when hidden ----------
let hidden = false;
document.addEventListener('visibilitychange', () => {
  hidden = document.hidden;
  if (hidden) { C.shieldUp(A.game); shieldPtrs.clear(); A.save(); }
  pauseAudio(hidden);
  last = performance.now();
});
addEventListener('pagehide', () => A.save());
for (const ev of ['resize', 'orientationchange', 'pageshow', 'focus']) addEventListener(ev, () => { resize(); setTimeout(resize, 300); });
window.visualViewport?.addEventListener('resize', resize);
document.addEventListener('visibilitychange', () => { if (!document.hidden) resize(); });

// ---------- loop ----------
function drainEvents() {
  const G = A.game;
  for (const ev of G.events) {
    onEvent(ev, view);
    onFightEvent(ev);
    if (ev.type === 'toast') toast(ev);
    if (ev.type === 'save') A.save();
  }
  G.events.length = 0;
}

let lastModal = null;
function render() {
  const { W, H, L } = A;
  A.regions = [];
  ctx.fillStyle = INK; ctx.fillRect(0, 0, W, H);
  (SCREENS[A.tab] || SCREENS.fight).draw(menuBg());
  drawHudStrip(() => { A.modal = 'settings'; sfx('ui'); });
  if (A.tab === 'fight' && A.game.run) drawBottomPanel(hud);
  else if (A.tab === 'fight') { ctx.fillStyle = '#17121f'; ctx.fillRect(0, L.PANEL, W, L.TABS - L.PANEL); ctx.fillStyle = '#3d3150'; ctx.fillRect(0, L.PANEL + 1, W, 1); drawTitleTips(); }
  drawTabs(id => A.setTab(id));
  if (A.modal !== lastModal) { lastModal = A.modal; A.modalT = DEMO ? -9 : A.t; }
  if (!DEMO) checkHints(); // first-time tips, once each (ui/hints.js)
  if (A.modal) MODALS[A.modal]?.draw();
  drawToasts(ctx);
}

let last = performance.now(), acc = 0;
A.tick = dt => tick(dt); A.render = () => render(); A.boot = p => boot(p); // soak test hooks
// One real-time tick: sim at a fixed 60 Hz (scaled by slow-mo), then events → FX. Shared by the live loop,
// the demo scenes and the frame-capture tool so captures show exactly what the phone shows.
function tick(dt) {
  A.t += dt;
  setMusic(!DEMO && A.tab === 'fight' && !A.modal && A.game.run ? (A.game.run.mode === 'abyss' ? 9 : A.game.run.biome) : 0);
  const G = A.game, ts = timeScale();
  if (A.tab === 'fight' && !A.modal && G.run) {
    acc += dt * ts;
    let n = 0;
    while (acc >= DT - 1e-9 && n++ < 8) { G.step(DT); acc -= DT; }
    if (acc > DT) acc = 0;
  } else acc = 0;
  drainEvents();
  updateFx(dt * ts, dt);
  updateToasts(dt);
}
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!hidden && !A.frozen) {
    tick(dt);
    saveT += dt;
    if (saveT > 15) A.save();
  }
  if (!A.captured) render();
  requestAnimationFrame(frame);
}

// ---------- frame capture: ?demo=<scene>&cap=<frames>&every=<sim frames per shot>&cols=<n> ----------
// Advances the real loop deterministically (1/60 s ticks) and paints every captured frame into one grid
// canvas (1 game px = 1 px). tools/capture.sh screenshots it; tools/frames.py slices it into GIFs/filmstrips.
function capture(n, every, cols) {
  // cs = output px per game px (default 1); the device-resolution canvas is resampled nearest-neighbour
  const cs = +(params.get('cs') || 1), W = A.W * cs, H = A.H * cs, rows = Math.ceil(n / cols);
  const grid = document.createElement('canvas');
  grid.width = W * cols; grid.height = H * rows;
  const g = grid.getContext('2d');
  g.imageSmoothingEnabled = false;
  A.capF = 0;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < every; j++) { A.capHook?.(A.capF++); tick(DT); }
    render();
    g.drawImage(canvas, (i % cols) * W, Math.floor(i / cols) * H, W, H);
  }
  canvas.style.display = 'none';
  grid.style.cssText = 'position:fixed;left:0;top:0;transform:none;image-rendering:pixelated';
  document.body.appendChild(grid);
  A.captured = true;
  document.body.setAttribute('data-captured', `${W}x${H}x${n}`);
}

// ---------- demo scenes (screenshots / dev) ----------
function demoProfile(level = 7) {
  const p = newProfile();
  p.level = level; p.gold = 1240; p.gems = 12; p.xp = 0; p.shards = 86;
  p.best.room = 9; p.stats.runs = 3; p.stats.kills = 214; p.stats.bosses = 0;
  p.skills = ['mend', 'zap', 'smash', null];
  const G = new Game(p, 4242), rng = G.rng;
  const add = spec => { const it = makeItem(p, rng, spec); it.isNew = false; p.items.push(it); return it; };
  add({ slot: 'weapon', type: 'axe', r: 2, L: 6 });
  add({ slot: 'weapon', type: 'dagger', r: 1, L: 5 });
  add({ slot: 'weapon', type: 'bow', r: 3, L: 4 });
  add({ slot: 'weapon', type: 'hammer', r: 0, L: 3 });
  add({ slot: 'helm', set: 'ratking', r: 2, L: 6 });
  add({ slot: 'chest', set: 'ratking', r: 3, L: 6 });
  add({ slot: 'gloves', r: 1, L: 5 });
  add({ slot: 'boots', r: 2, L: 4 });
  add({ slot: 'charm', type: 'whetstone', r: 2, L: 5 });
  for (let i = 0; i < 9; i++) add({ L: 2 + (i % 5), r: [0, 0, 1, 1, 2, 0, 3, 1, 4][i] });
  p.items[p.items.length - 2].isNew = true; p.items[p.items.length - 1].isNew = true;
  G.equipBest();
  p.tokens.ratking = 2;
  return p;
}

function botTap(G) {
  const foes = G.enemies.filter(e => !e.dead);
  const t = foes.find(e => e.uid === G.p.target && !e.object) || foes[0];
  if (t) { const q = view.pos[t.uid]; if (q) C.tapEnemy(G, t.uid); }
}
function simulate(frames, bot, until) {
  for (let i = 0; i < frames; i++) {
    if (bot) bot(A.game, i);
    tick(DT);
    render();
    if (until && until(A.game, i)) break;
  }
}

function setupDemo(name) {
  const p = demoProfile(name === 'boss' ? 12 : 7);
  boot(p);
  const G = A.game;
  render();
  const runTo = (room, type, boons = {}) => {
    G.startRun({ room, type, boons, history: ['fight', 'fight', 'treasure', 'elite', 'mini', 'fight', 'shrine', 'fight', 'event', 'elite', 'treasure'].slice(0, room - 1) });
    G.events.length = 0;
    simulate(Math.ceil((type === 'boss' ? 2.5 : 1) * 60));
  };
  switch (name) {
    case 'fight': {
      runTo(4, 'fight', { whetstone: 1 });
      G.run.waves[0] = [{ id: 'rat' }, { id: 'slime' }, { id: 'bat' }];
      G.enemies = []; G.spawnWave(0);
      G.enemies.forEach(e => { e.timer = 9; });
      simulate(100);
      const [rat, slime, bat] = G.enemies;
      G.p.target = slime.uid;
      slime.hp = slime.hpMax * 0.9;
      C.dealDamage(G, slime, 12, { kind: 'hit', weapon: true }); simulate(14);
      C.dealDamage(G, slime, 19, { kind: 'hit', crit: true, critMult: 2, weapon: true }); simulate(8);
      rat.hp = rat.hpMax * 0.7;
      bat.state = 'windup'; bat.kind = { mult: 1, cost: 1, windup: 0.6 }; bat.windMax = 0.6; bat.wind = 0.18;
      G.p.frenzy = 3; G.p.frenzyTarget = slime.uid; G.p.cdLeft = G.st.cd * 0.45;
      G.p.skillCd[1] = 8;
      simulate(4);
      break;
    }
    case 'doors': {
      runTo(3, 'fight');
      G.run.waves.length = 1;
      G.enemies.forEach(e => C.killEnemy(G, e));
      simulate(160);
      G.run.doors = [{ type: 'elite' }, { type: 'shrine' }];
      simulate(30);
      break;
    }
    case 'boss': {
      runTo(12, 'boss', { whetstone: 2, chain: 1, keenedge: 1 });
      simulate(60 * 4);
      const b = G.enemies.find(e => e.boss);
      b.hp = b.hpMax * 0.58; b.state = 'idle'; b.st.stun = 0;
      simulate(100);
      b.attacks = 2; b.timer = 0.01; b.state = 'idle';
      simulate(200, null, () => b.state === 'windup' && b.kind.heavy && b.wind < b.windMax * 0.55);
      break;
    }
    case 'mini': {
      runTo(6, 'mini');
      simulate(60 * 9, (g, i) => { if (i % 10 === 0) botTap(g); }, (g, i) => i > 400 && g.enemies.some(e => e.id === 'tombstone'));
      simulate(10);
      break;
    }
    case 'boons': runTo(5, 'shrine'); simulate(80); break;
    case 'gear': A.tab = 'gear'; break;
    case 'card': A.tab = 'gear'; gear.sel = p.items.find(i => i.slot === 'weapon' && i.r === 3)?.id; break;
    case 'skills': A.tab = 'gear'; gear.sub = 'skills'; break;
    case 'death': runTo(7, 'fight'); G.p.hp = 1; G.p.dead = true; G.run.gained = { gold: 342, xp: 610, items: 6, levels: 1, best: { name: 'Runed Bow', r: 3, slot: 'weapon', type: 'bow' } }; G.run.kills = 41; G.onDeath(); simulate(90); break;
    case 'victory': runTo(12, 'boss'); G.enemies.forEach(e => C.killEnemy(G, e)); G.run.gained = { gold: 2210, xp: 1900, items: 17, levels: 3, best: { name: "Rat King's Crown", r: 3, slot: 'helm', set: 'ratking' } }; G.run.kills = 118; G.victory(); simulate(90); break;
    case 'settings': A.modal = 'settings'; break;
    case 'forge': A.tab = 'forge'; break;
    case 'map': A.tab = 'map'; break;
    case 'title': break;
    case 'elite': runTo(5, 'elite'); G.run.waves = [G.run.waves[1]]; G.enemies = []; G.spawnWave(0); simulate(80); G.enemies.forEach(e => { e.timer = 9; }); simulate(70, (g, i) => { if (i === 40) C.tapEnemy(g, g.enemies.find(e => e.elite).uid); }); { const e = G.enemies.find(x => x.elite); e.state = 'windup'; e.kind = { mult: 1, cost: 1, windup: 1 }; e.windMax = 1; e.wind = 0.4; } simulate(3); break;
    case 'treasure': runTo(3, 'treasure'); simulate(60); C.tapEnemy(G, G.enemies[0].uid); simulate(6); break;
    case 'goblin': runTo(8, 'event'); simulate(90, (g, i) => { if (i % 4 === 0 && g.enemies[0]) C.tapEnemy(g, g.enemies[0].uid); }); break;
    case 'plague': {
      runTo(12, 'boss', { whetstone: 3, keenedge: 2 });
      const b = G.enemies.find(e => e.boss); b.hp = b.hpMax * 0.3; G.enemies.filter(e => e.minion).forEach(e => C.killEnemy(G, e));
      simulate(60 * 10, (g, i) => { if (i % 30 === 0) { const r = g.enemies.find(e => e.minion); if (r) C.killEnemy(g, r); } }, g => b.state === 'windup' && b.kind.unblockable && b.wind < b.windMax * 0.6);
      break;
    }
    case 'autoplay': {
      // Plays whole runs with a bot, rendering every frame and visiting every tab; reports errors into the DOM.
      const report = { runs: [], errors: [] };
      try {
        const P = newProfile(); boot(P);
        const g = A.game;
        for (let r = 0; r < 3; r++) {
          g.startRun();
          let f = 0;
          while (!['dead', 'victory'].includes(g.run.phase) && f < 60 * 60 * 20) {
            f++;
            const run = g.run;
            if (run.phase === 'doors' && f % 30 === 0) { A.tab = 'gear'; render(); gear.sel = g.profile.items[0]?.id; render(); gear.sub = 'skills'; render(); gear.sub = 'items'; gear.sel = null; A.tab = 'fight'; g.equipBest(); g.chooseDoor(f % 2 ? 0 : run.doors.length - 1); }
            if (run.phase === 'boon' && f % 30 === 0) g.pickBoon(f % 3);
            if (run.phase === 'fight') {
              const danger = g.enemies.find(e => e.state === 'windup' && e.wind < 0.15 && !e.kind.unblockable);
              if (danger) C.shieldDown(g); else if (g.p.holding && g.time - g.p.holdStart > 0.3) C.shieldUp(g);
              if (f % 9 === 0) botTap(g);
              if (f % 120 === 0) for (let i = 0; i < 4; i++) C.useSkill(g, i);
            }
            tick(DT);
            if (f % 2 === 0) render();
          }
          report.runs.push(`${g.run.phase}@${g.run.room} L${g.profile.level} ${Math.round(g.time)}s`);
        }
        for (const t of ['forge', 'shop', 'map']) { A.tab = t; render(); }
        A.tab = 'fight'; A.modal = 'settings'; render(); A.modal = null;
      } catch (err) { report.errors.push(String(err && err.stack || err)); }
      document.body.setAttribute('data-report', JSON.stringify(report));
      break;
    }
    // ---- animated scenes for tools/capture.sh (A.capHook runs once per 1/60 s tick during the capture) ----
    case 'door': {
      runTo(4, 'fight'); G.run.waves.length = 1; G.enemies.forEach(e => C.killEnemy(G, e)); simulate(150);
      G.run.doors = [{ type: params.get('t1') || 'elite' }, { type: params.get('t2') || 'shrine' }]; G.events.length = 0;
      let set = false;
      A.capHook = f => { if (f === 30) G.chooseDoor(+(params.get('pick') || 0)); if (!set && G.run.phase === 'intro') { set = true; if (G.run.type === 'elite') G.run.waves = [[{ id: 'rat' }, { id: 'bat' }, { id: 'slime', elite: true, affix: 'enraged', pref: [0.5, 0.42] }]]; } G.enemies.forEach(e => { e.timer = 9; }); };
      break;
    }
    case 'start': p.best.room = 0; A.capHook = f => { if (f === 20) G.startRun(null, { descend: true }); }; break;
    case 'entrances': {
      runTo(4, 'fight'); G.enemies = []; G.run.wave = 0;
      G.run.waves = [[{ id: 'rat' }, { id: 'bat' }, { id: 'slime' }, { id: 'wisp' }], [{ id: 'ant', pack: 3 }, { id: 'goldgoblin', pref: [0.5, 0.55] }], [{ id: 'rat', elite: true, affix: 'swift', pref: [0.5, 0.42] }, { id: 'slime' }]];
      G.spawnWave(0); G.events.length = 0;
      A.capHook = f => { G.enemies.forEach(e => { e.timer = 9; }); if (f === 140 || f === 280) G.enemies.forEach(e => { if (!e.dead) { e.dead = true; } }); };
      break;
    }
    case 'bossin': { runTo(11, 'fight'); G.run.waves.length = 1; G.enemies.forEach(e => C.killEnemy(G, e)); simulate(150); G.run.doors = [{ type: 'boss' }]; A.capHook = f => { if (f === 2) G.chooseDoor(0); if (f === 3) G.skipWalk(); }; break; }
    case 'clear': {
      runTo(4, 'fight'); G.run.waves = [G.run.waves[0]]; simulate(90);
      G.enemies.forEach((e, i) => { e.timer = 9; if (i) C.killEnemy(G, e); });
      simulate(40);
      const last = G.enemies.find(e => !e.dead); last.hp = 1; G.p.hp = G.st.maxHp * 0.55; G.p.cdLeft = 0;
      A.capHook = f => { if (f === 12) { G.st.critChance = 1; C.tapEnemy(G, last.uid); } };
      break;
    }
    case 'boondeal': runTo(5, 'shrine'); A.capHook = f => { if (f === 110) G.pickBoon(1); }; break;
    case 'chestopen': runTo(3, 'treasure'); simulate(60); A.capHook = f => { if (f === 10 || f === 18 || f === 26) C.tapEnemy(G, G.enemies[0]?.uid); }; break;
    case 'levelup': runTo(4, 'fight'); simulate(60); A.capHook = f => { G.enemies.forEach(e => { e.timer = 9; }); if (f === 10) G.gainXp(1e3); }; break;
    case 'setpiece': runTo(4, 'fight'); simulate(60); A.capHook = f => { G.enemies.forEach(e => { e.timer = 9; }); if (f === 10) { const it = makeItem(p, G.rng, { slot: 'gloves', set: 'ratking', r: 3, L: 6 }); G.addItem(it, G.enemies[0]); } }; break;
    case 'dying': runTo(7, 'fight'); simulate(60); G.run.gained = { gold: 342, xp: 610, items: 6, levels: 1, best: { name: 'Runed Bow', r: 3, slot: 'weapon', type: 'bow' } }; A.capHook = f => { if (f === 10) { G.p.hp = 1; C.hurtPlayer(G, G.enemies[0], 1e6); } }; break;
    case 'winning': runTo(12, 'boss'); simulate(60 * 5); G.run.gained = { gold: 2210, xp: 1900, items: 17, levels: 3, best: { name: "Rat King's Crown", r: 3, slot: 'helm', set: 'ratking' } }; A.capHook = f => { if (f === 10) C.killEnemy(G, G.enemies.find(e => e.boss)); if (G.run.phase === 'boon' && f > 60) G.pickBoon(0); }; break;
    case 'toast': runTo(2, 'fight'); toast({ icon: 'star', text: 'LEVEL 8!', pri: 4 }); simulate(30); break;
    default: A.demos?.[name]?.({ G, p, simulate, botTap, render, runTo }); break; // content-pack demo scenes (src/content/bkit/demo.js)
  }
  if (params.get('live') !== '1') A.frozen = true;
}

// ---------- errors: exposed for tests (data-error) and shown with ?dev=1 ----------
addEventListener('error', e => { document.body.setAttribute('data-error', String(e.message)); A.lastError = String(e.message); });
addEventListener('unhandledrejection', e => { document.body.setAttribute('data-error', String(e.reason)); });

// ---------- start ----------
resize();
if (DEMO) {
  setupDemo(DEMO);
  if (params.has('cap')) capture(+params.get('cap'), +(params.get('every') || 3), +(params.get('cols') || 10));
}
else boot(loadProfile());
requestAnimationFrame(t => { last = t; frame(t); });

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost') && !DEMO)
  navigator.serviceWorker.register('sw.js').catch(() => {});
