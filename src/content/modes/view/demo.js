// Demo scenes for the modes pack (screenshots / frame capture): ?demo=d-map, d-rift, d-ev-<event>, d-lock,
// d-conduit, d-cups, d-rocks, d-merchant, d-belt, d-unlock, d-twodoor, d-plan, d-summary.
import { A } from '../../../ui/kit.js';
import * as C from '../../../sim/combat.js';
import { makeItem } from '../../../sim/loot.js';
import { MG, startMinigame, begin } from '../../../ui/minigames/core.js';
import { lockpickAuto } from '../../../ui/minigames/lockpick.js';
import { conduitAuto } from '../../../ui/minigames/conduit.js';
import { mapUI } from '../../../ui/screens/map.js';
import { M } from '../common.js';
import { restock } from '../merchant.js';
import { addConsumable } from '../belt.js';
import { makeCard } from '../bounty.js';
import { RIFT_TIERS } from '../rifts.js';
import { lockpickReward, conduitReward } from '../rewards.js';
import { giveGold, giveShards, giveGems, giveCandy, giveItem, giveCur } from '../common.js';

const D = A.demos ||= {};
const rich = (p, L = 62) => {
  p.level = 24; p.gold = 48250; p.gems = 64; p.best = { biome: 5, room: 12 }; p.stats.bosses = 6; p.stats.rooms = 70;
  for (const slot of ['weapon', 'helm', 'chest', 'gloves', 'boots']) { const it = makeItem(p, A.game.rng, { slot, type: slot === 'weapon' ? 'axe' : undefined, r: 4, L }); it.isNew = false; p.items.push(it); p.equip[slot] = it.id; }
  A.game.recalc();
};
// put the run into `room` of biome b with the given plan entry and enter it
function enter(G, b, room, entry) {
  G.startRun({ biome: b, room, type: entry.type, boons: { whetstone: 2 }, history: Array(room - 1).fill('fight') });
  G.run.plan[room - 1] = entry;
  G.enterRoom(room, entry.type);
  G.events.length = 0;
}

D['d-map'] = ({ G, p }) => { rich(p); M(p).abyss.unlocked = false; p.startBiome = 4; A.tab = 'map'; mapUI.sub = 'descent'; };
D['d-rift'] = ({ G, p }) => {
  rich(p); Object.assign(M(p).riftKeys, { rare: 3, epic: 1, legendary: 1, mythic: 0 });
  A.tab = 'map'; mapUI.sub = 'rifts'; mapUI.tier = 'epic'; mapUI.heat = ['shielded', 'timeattack', 'rust']; mapUI.heatInfo = 'timeattack';
};
D['d-bounty'] = ({ G, p }) => {
  rich(p);
  for (const t of ['common', 'rare', 'legendary']) M(p).bounty.cards[t] = makeCard(p, t, G.rng);
  M(p).bounty.cards.common.slots.forEach((s, i) => { s.done = i < 7; });
  M(p).bounty.cards.rare.slots.forEach((s, i) => { s.done = i % 3 === 0; });
  p.workshop.shiny = 1; p.meta.shinyKills = 640;
  A.tab = 'map'; mapUI.sub = 'bounty'; mapUI.bsel = { tier: 'rare', i: 9 };
};
for (const ev of ['fountain', 'altar', 'gambler', 'lockpick', 'conduit', 'rocks', 'willow', 'goblin', 'adventurer', 'mirror']) {
  D['d-ev-' + ev] = ({ G, p, simulate, botTap }) => {
    rich(p);
    enter(G, 3, 5, { type: 'event', ev, surprise: true });
    simulate(ev === 'rocks' ? 50 : ['willow', 'mirror', 'adventurer', 'goblin'].includes(ev) ? 170 : 110, (g, i) => { g.enemies.forEach(e => { if (!e.object) e.timer = 9; }); if (['willow', 'goblin', 'adventurer'].includes(ev) && i > 70 && i < 150 && i % 6 === 0) { const o = g.enemies.find(e => e.object && !e.dead); if (o) C.tapEnemy(g, o.uid); } });
    if (ev === 'mirror') { const m = G.enemies.find(e => e.id === 'mirror'); if (m) { m.hp = m.hpMax * 0.62; m.timer = 9; } }
  };
}
D['d-lock'] = ({ G, p }) => {
  rich(p); enter(G, 3, 5, { type: 'event', ev: 'lockpick' });
  let started = false;
  A.capHook = f => {
    if (!started && G.run.phase === 'event' && f > 40) { started = true; startMinigame('lockpick', { tier: 1, onDone: res => lockpickReward(G, res) }); }
    const m = MG.cur;
    if (m && f === 75 && m.state === 'intro') begin(m);
    if (m && m.state === 'play' && m.phase === 'repeat' && f % 9 === 0) lockpickAuto(m, f === 270);
  };
};
D['d-conduit'] = ({ G, p }) => {
  rich(p); enter(G, 3, 5, { type: 'event', ev: 'conduit' });
  let started = false;
  A.capHook = f => {
    if (!started && G.run.phase === 'event' && f > 30) { started = true; startMinigame('conduit', { onDone: res => conduitReward(G, res) }); }
    const m = MG.cur;
    if (m && f === 60 && m.state === 'intro') begin(m);
    if (m && m.state === 'play') conduitAuto(m, false);
  };
};
D['d-cups'] = ({ G, p }) => { rich(p); startMinigame('cups', { stake: 1200, onDone: () => [] }); A.capHook = f => { const m = MG.cur; if (m && f === 30 && m.state === 'intro') begin(m); }; };
D['d-rocks'] = ({ G, p }) => { rich(p); startMinigame('rocks', { onDone: () => [] }); A.capHook = f => { const m = MG.cur; if (m && f === 20 && m.state === 'intro') begin(m); }; };
D['d-merchant'] = ({ G, p, simulate }) => {
  rich(p); p.workshop.merch = 1; M(p).skips = 1;
  enter(G, 3, 11, { type: 'merchant' });
  restock(G, true);
  M(p).merchant.stock[1].sold = true; M(p).merchant.invest = { slots: 1, rarity: 0 };
  simulate(80);
};
D['d-belt'] = ({ G, p, simulate }) => {
  rich(p);
  enter(G, 3, 4, { type: 'fight' });
  simulate(100, g => g.enemies.forEach(e => { e.timer = 9; }));
  M(p).belt = ['bomb', 'frost', 'focus'];
  (G.p.buffs ||= {}).spice = 9; G.p.buffs.brick = 3.5;
  G.enemies[0].variant = 'rare'; G.enemies[0].hp *= 2.5; G.enemies[0].hpMax *= 2.5;
  simulate(20, g => g.enemies.forEach(e => { e.timer = 9; }));
};
D['d-unlock'] = ({ G, p, simulate }) => {
  rich(p);
  enter(G, 3, 4, { type: 'fight' });
  G.run.plan[4] = { type: 'treasure', surprise: true };
  G.run.waves.length = 1;
  simulate(90, g => g.enemies.forEach(e => { e.timer = 9; }));
  A.capHook = f => { G.enemies.forEach(e => { e.timer = 9; }); if (f === 8) G.enemies.forEach(e => C.killEnemy(G, e)); if (f === 330) G.chooseDoor(0); };
};
D['d-twodoor'] = ({ G, p, simulate }) => {
  rich(p);
  enter(G, 3, 3, { type: 'fight' });
  G.run.plan[3] = { choice: [{ type: 'elite' }, { type: 'shrine' }] };
  simulate(110, g => g.enemies.forEach(e => { e.timer = 9; }));
};
D['d-twodoor-open'] = ({ G, p, simulate }) => {
  rich(p);
  enter(G, 1, 3, { type: 'fight' });
  G.run.plan[3] = { choice: [{ type: 'event', ev: 'altar' }, { type: 'event', ev: 'fountain' }] };
  G.run.waves.length = 1;
  simulate(90, g => g.enemies.forEach(e => { e.timer = 9; }));
  simulate(160, g => g.enemies.forEach(e => { if (!e.dead && !C.entering(g, e)) C.killEnemy(g, e); }));
  simulate(150);
};
D['d-summary'] = ({ G, p, simulate }) => {
  rich(p); M(p).riftKeys.legendary = 1;
  G.startRun(null, { mode: 'rift', biome: 1, ext: { tier: 'legendary', heat: ['shielded', 'rust'] } });
  G.pickBoon(0);
  G.run.room = 10; G.run.phase = 'clear';
  const lines = [];
  const T = RIFT_TIERS.legendary;
  giveGold(G, 52000, lines); giveShards(G, 156, lines); giveGems(G, 10, lines); giveCur(G, 'gamble', 14, lines, 'GAMBLE CHESTS', 'chestSmall', '#ffe58a');
  giveCandy(G, lines); giveItem(G, { slot: 'charm', r: 4 }, lines); giveCur(G, 'core', 1, lines, 'UNSTABLE CORE', 'core', '#d89aff');
  G.run.ext.summary = { ok: true, lines, time: 431, mult: 1.6 * 1 }; G.run.phase = 'riftdone';
  simulate(200);
  void T;
};

// Browser smoke test: plays biome runs, a rift and the Abyss with rendering on, visits every modes screen and
// minigame; reports into body[data-report]. ?demo=d-autoplay
import { modesBot } from '../bot.js';
import { finish } from '../../../ui/minigames/core.js';
D['d-autoplay'] = ({ G, p, render, simulate }) => {
  const report = { runs: [], errors: [] };
  try {
    rich(p, 130); M(p).riftKeys.epic = 1; M(p).abyss.unlocked = true; p.best.biome = 8; p.level = 60; G.recalc();
    const step = (g, f) => {
      if (modesBot(g)) return;
      const run = g.run;
      if (run.phase === 'doors' && f % 20 === 0) g.chooseDoor(f % run.doors.length);
      if (run.phase === 'boon' && f % 20 === 0) g.pickBoon(f % 3);
      if (run.phase === 'fight') {
        if (f % 7 === 0) { const t = g.enemies.find(e => !e.dead); if (t) C.tapEnemy(g, t.uid); }
        if (f % 90 === 0) for (let i = 0; i < 4; i++) C.useSkill(g, i);
        g.p.hp = Math.max(g.p.hp, g.st.maxHp * 0.5); g.p.immortalT = 1; // god mode: this tests the flow, not balance
      }
    };
    const play = (opts, maxF) => {
      G.startRun(null, opts);
      let f = 0;
      simulate(maxF, (g, i) => { f = i; if (g.run) step(g, i); }, g => !g.run || ['dead', 'victory', 'riftdone'].includes(g.run.phase));
      report.runs.push(`${opts.mode || 'biome'}: ${G.run?.phase}@${G.run?.room} f${f}`);
      if (G.run?.phase === 'riftdone') { for (let i = 0; i < 90; i++) { A.t += 1 / 60; render(); } }
    };
    play({ biome: 3 }, 60 * 60 * 12);
    play({ mode: 'rift', biome: 1, ext: { tier: 'epic', heat: ['shielded', 'timeattack', 'crowded'] } }, 60 * 60 * 10);
    play({ mode: 'abyss', biome: 8 }, 60 * 60 * 3);
    for (const sub of ['descent', 'rifts', 'bounty']) { A.tab = 'map'; mapUI.sub = sub; render(); }
    A.tab = 'shop'; render(); A.openMerchant(); render(); A.modal = null;
    for (const id of ['lockpick', 'conduit', 'cups', 'rocks']) { startMinigame(id, { tier: 0, stake: 100 }); for (let i = 0; i < 40; i++) { A.t += 1 / 60; render(); } MG.cur && begin(MG.cur); for (let i = 0; i < 200; i++) { A.t += 1 / 60; render(); } if (MG.cur) finish(MG.cur, { ok: true, hits: 3, tier: 1, size: 2, wins: 1, payout: 200, smashed: 4, landed: 1 }); render(); MG.cur = null; A.modal = null; }
    A.tab = 'fight';
  } catch (err) { report.errors.push(String(err && err.stack || err)); }
  document.body.setAttribute('data-report', JSON.stringify(report));
};
