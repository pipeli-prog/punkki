// Soak test (?demo=soak&min=20): a randomized autoplayer in the real browser build. It plays fights with a simple
// bot, but also taps random buttons on every screen and modal, switches tabs, opens chests, runs minigames, starts
// biome runs, rifts and the Abyss, for N simulated minutes as fast as the machine allows. It reports errors, stuck
// states (no progress for 90 s of sim time) and frame times into <body data-soak="..."> (read with --dump-dom).
import { A } from './kit.js';
import * as C from '../sim/combat.js';
import { tapHazard } from '../sim/hazards.js';
import { DT, newProfile, Game } from '../sim/game.js';
import { makeItem } from '../sim/loot.js';
import { M } from '../content/modes/common.js';
import { RIFT_IDS, HEAT_IDS } from '../content/modes/rifts.js';
import { checkHints } from './hints.js';
import { minigameOpen } from './minigames/index.js';
import { modesBot } from '../content/modes/bot.js';

const TABS = ['fight', 'gear', 'forge', 'shop', 'map'];
export function soak({ minutes = 20, onDone, sync = false }) {
  const G0 = A.game, rnd = Math.random;
  const R = { frames: 0, errors: [], stuck: [], runs: 0, modes: {}, taps: 0, modals: {}, tabs: {}, retreats: 0, minigames: 0, renderMs: [], tickMs: [] };
  addEventListener('error', e => R.errors.push(String(e.message).slice(0, 120)));
  addEventListener('unhandledrejection', e => R.errors.push('promise: ' + String(e.reason).slice(0, 120)));
  window.confirm = () => false; window.prompt = () => null; window.alert = () => {};
  // phase 1: a fresh save (tab unlocks, first hints, first runs); phase 2: a rich late-game save (every mode)
  const rich = () => {
    const p = newProfile(), g = new Game(p, 77);
    Object.assign(p, { level: 45, gold: 5e7, gems: 900, shards: 2e5 }); p.best = { biome: 8, room: 12 }; p.meta.bestD = 96;
    for (const s of ['weapon', 'helm', 'chest', 'gloves', 'boots', 'charm', 'weapon', 'helm']) { const it = makeItem(p, g.rng, { slot: s, r: 5, L: 120 }); it.emp = 10; p.items.push(it); }
    for (let i = 0; i < 40; i++) p.items.push(makeItem(p, g.rng, { L: 60 + i, r: i % 6 }));
    Object.assign(p.keyring, { wood: 5, iron: 5, gold: 3, mythic: 2 }); Object.assign(p.stock, { keychest: 3, lockpick: 3, core: 3, gamble: 10, sing: 1 });
    const m = M(p); m.abyss.unlocked = true; Object.assign(m.riftKeys, { rare: 4, epic: 3, legendary: 2, mythic: 1 });
    p.workshop = { dualwield: 1, charm2: 1, nose: 3, secret: 3, merch: 2, cartographer: 1, scroll: 1 };
    for (const k of Object.keys(p.tokens)) p.tokens[k] = 6;
    return p;
  };
  let sig = '', sigT = 0, tabT = 0, phase = 1, lastRoomT = 0;
  const total = minutes * 3600;
  const tapRandom = (filter = r => r.onTap || r.onDown) => {
    const hudOk = rnd() < 0.1; // the HUD strip (settings, currency info) only now and then
    const rs = A.regions.filter(r => filter(r) && (hudOk || r.y >= A.L.FIELD || A.modal));
    if (!rs.length) return false;
    const r = rs[Math.floor(rnd() * rs.length)];
    try { r.onDown?.(r.x + r.w / 2, r.y + r.h / 2); r.onRelease?.(); r.onTap?.(r.x + r.w / 2, r.y + r.h / 2); } catch (e) { R.errors.push('tap: ' + String(e.message).slice(0, 100)); }
    R.taps++; return true;
  };
  const startSomething = G => {
    const pr = G.profile, k = rnd();
    const keys = M(pr).riftKeys, tier = RIFT_IDS.find(t => keys[t] > 0);
    if (k < 0.35 && tier && (pr.best?.biome || 1) >= 3) G.startRun(null, { mode: 'rift', biome: 1, ext: { tier, heat: HEAT_IDS.slice(0, Math.floor(rnd() * 3)) } });
    else if (k < 0.6 && M(pr).abyss.unlocked) G.startRun(null, { mode: 'abyss', biome: 8 });
    else G.startRun(null, { biome: 1 + Math.floor(rnd() * (pr.best?.biome || 1)) });
  };
  let lastRun = null;
  const step = () => {
    const G = A.game, run = G.run;
    const pk = !run ? 'norun' : A.modal ? 'modal' : A.tab !== 'fight' ? 'tab' : run.phase; (R.phases ||= {})[pk] = (R.phases[pk] || 0) + 1;
    if (run && run !== lastRun) { lastRun = run; R.runs++; const m = run.mode || 'biome'; R.modes[m] = (R.modes[m] || 0) + 1; R.maxRoom = Math.max(R.maxRoom || 0, run.room); }
    // minigames and modals: tap around (their own buttons), close them if they linger
    if (minigameOpen?.()) { R.minigames++; if (rnd() < 0.3) tapRandom(); return; }
    if (A.modal) { R.modals[A.modal] = (R.modals[A.modal] || 0) + 1; if (rnd() < 0.15) tapRandom(r => r.button || r.onTap); if (R.modals[A.modal] % 120 === 0) A.modal = null; return; }
    // wander the menus now and then
    if (A.tab !== 'fight') { tabT -= DT; if (rnd() < 0.08) tapRandom(r => r.button || r.onTap); if (tabT <= 0) A.setTab('fight'); return; }
    if (rnd() < 0.0008) { const t = TABS[1 + Math.floor(rnd() * 4)]; A.setTab(t); R.tabs[t] = (R.tabs[t] || 0) + 1; tabT = 2 + rnd() * 6; return; }
    if (!run) { if (rnd() < 0.05) startSomething(G); return; }
    const ph = run.phase;
    if (['dead', 'victory', 'riftdone'].includes(ph)) { if (rnd() < 0.03) { if (rnd() < 0.5 || !tapRandom(r => r.button)) { G.run = null; G.profile.run = null; startSomething(G); } } return; }
    if (ph === 'walk') { if (rnd() < 0.2) G.skipWalk?.(); return; }
    if (run.mode === 'abyss' && (run.ext?.seg || 0) >= 1 && ph === 'doors') { G.retreat(); return; } // one Abyss segment per visit
    if (ph === 'fight') {
      if (run.roomTime > 200) { G.retreat(); R.retreats++; return; }
      const danger = G.enemies.find(e => e.state === 'windup' && e.wind < 0.3 && !e.kind?.unblockable);
      if (danger && !G.p.holding && rnd() < 0.3) C.shieldDown(G);
      if (!danger && G.p.holding) C.shieldUp(G);
      if (rnd() < 0.02) for (let i = 0; i < 4; i++) C.useSkill(G, i);
      if (rnd() < 0.003) tapRandom(r => r.onDown && !r.enemy); // belt slots, skills, shield via the HUD
      if (rnd() < 0.12) {
        const hz = (G.hazards || []).find(h => h.taps > 0 && !h.dead);
        if (hz) tapHazard(G, hz.id);
        else { const f = G.enemies.filter(e => !e.dead && !e.untargetable && !e.hidden); const t = f[Math.floor(rnd() * f.length)]; if (t) C.tapEnemy(G, t.uid); }
      }
      return;
    }
    // doors, boons, events, merchant, intro, clear: tap the screen's own buttons/regions (and sometimes decide like a player)
    if (rnd() < 0.01 && modesBot(G)) return;
    if (rnd() < 0.06) tapRandom(r => r.onTap || (r.onDown && !r.enemy));
    if (ph === 'doors' && rnd() < 0.01) G.chooseDoor(Math.floor(rnd() * run.doors.length));
    if (ph === 'boon' && rnd() < 0.01) G.pickBoon(Math.floor(rnd() * 3));
  };
  const progress = () => {
    const G = A.game, run = G.run;
    if (!run || A.tab !== 'fight' || A.modal || minigameOpen?.()) return 'idle';
    const hp = G.enemies.reduce((s, e) => s + (e.dead ? 0 : Math.round(e.hp)), 0);
    return `${run.mode}|${run.room}|${run.phase}|${hp}|${G.enemies.length}|${Math.round(G.p.hp)}|${run.ext?.seg || 0}`;
  };
  const chunk = () => {
    for (let i = 0; i < 120 && R.frames < total; i++) {
      step();
      const t0 = performance.now();
      try { A.tick(DT); } catch (e) { R.errors.push('tick: ' + String(e.message).slice(0, 100)); }
      const t1 = performance.now();
      try { A.render(); } catch (e) { R.errors.push('render: ' + String(e.message).slice(0, 100)); }
      const t2 = performance.now();
      if (R.frames % 10 === 0) { R.tickMs.push(t1 - t0); R.renderMs.push(t2 - t1); }
      if (t2 - t0 > 8) R.spikeN = (R.spikeN || 0) + 1;
      if (t2 - t0 > 8 && (R.spikes ||= []).length < 12) R.spikes.push(`${(t2 - t0).toFixed(0)}ms ${A.tab}/${A.modal || A.game.run?.phase || '-'}${A.game.run ? ' r' + A.game.run.room : ''} f${R.frames}`);
      if (A.tab === 'fight' && !A.modal) checkHints();
      R.frames++;
      const s = progress();
      if (s !== sig || s === 'idle') { sig = s; sigT = R.frames; }
      else if (R.frames - sigT > 90 * 60) { R.stuck.push(`${s} at ${(R.frames / 3600).toFixed(1)} min`); sigT = R.frames; A.game.retreat?.() || (A.game.run = null); }
      if (phase === 1 && R.frames > total * 0.3) { phase = 2; A.boot(rich()); A.tab = 'fight'; }
    }
    if (R.frames >= total) finish();
    else if (!sync) setTimeout(chunk, 0);
  };
  const finish = () => {
    const st = a => { const s = [...a].sort((x, y) => x - y); return { avg: +(s.reduce((x, y) => x + y, 0) / s.length).toFixed(2), p95: +s[Math.floor(s.length * 0.95)].toFixed(2), max: +s[s.length - 1].toFixed(2) }; };
    const out = { minutes, frames: R.frames, errors: R.errors.slice(0, 20), errorCount: R.errors.length, stuck: R.stuck, runs: R.runs, phases: R.phases, modes: R.modes, rooms: A.game.profile.stats.rooms, taps: R.taps, retreats: R.retreats,
      tabs: R.tabs, modals: R.modals, minigameFrames: R.minigames, renderMs: st(R.renderMs), spikesOver8ms: R.spikeN || 0, spikes: R.spikes || [], tickMs: st(R.tickMs), level: A.game.profile.level };
    document.body.setAttribute('data-soak', JSON.stringify(out));
    document.title = 'SOAK DONE';
    onDone?.(out);
  };
  void G0; void lastRoomT;
  A.boot(newProfile()); A.tab = 'fight';
  if (sync) { while (R.frames < total) chunk(); } // real-time frame costs (no virtual time): tools/soak.sh perf
  else setTimeout(chunk, 0);
}
A.demos ||= {};
A.demos.soak = () => { const q = new URLSearchParams(location.search); A.soakMode = true; soak({ minutes: +(q.get('min') || 20), sync: q.get('sync') === '1' }); };
