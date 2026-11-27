// Demo scenes for the meta screens (?demo=c-forge … ; capture: c-chest). Registered on A.demos (see main.js).
import { A } from '../kit.js';
import { makeItem } from '../../sim/loot.js';
import { ENEMIES } from '../../data/enemies.js';
import { SETS } from '../../data/sets.js';
import { WEAPONS, CHARMS, MODS } from '../../data/items.js';
import { SKILLS } from '../../data/skills.js';
import { openChest, openAll } from '../../meta/shop.js';
import { reveal, RV } from './reveal.js';
import { forge } from '../screens/forge.js';
import { gear } from '../gear.js';
import { J, openJournal } from '../screens/journal.js';
import * as F from '../../meta/forge.js';
import { noteItem } from '../../meta/effects.js';

function rich(G) {
  const p = G.profile;
  p.level = 24; p.gold = 184500; p.gems = 63; p.shards = 2140; p.xp = 0;
  p.best = { biome: 3, room: 7 }; p.meta.bestD = 31;
  Object.assign(p.keyring, { wood: 3, iron: 2, gold: 1, mythic: 0 });
  Object.assign(p.stock, { keychest: 2, lockpick: 3, core: 1, gamble: 5, sing: 0 });
  Object.assign(p.stats, { kills: 1840, bosses: 4, minis: 6, parries: 61, frenzies: 140, runs: 14, deaths: 6 });
  Object.assign(p.track, { hits: 3100, blocks: 160, goldEarned: 260000, chests: 44, items: 236, weapons: 70, armor: 120, elites: 31, skills: 420, empowers: 6, sorcery: 4, perms: 4 });
  Object.assign(p.workshop, { resilience: 1, lucky: 1, echo: 1, dualwield: 1 });
  Object.assign(p.candy, { vitality: 6, power: 4, swift: 2, wisdom: 3, greed: 9 });
  p.sacrifice = { dmg: 0.062, hp: 0.041 };
  p.skills = ['mend', 'zap', 'smash', 'critical'];
  const add = spec => { const it = makeItem(p, G.rng, spec); it.isNew = false; p.items.push(it); noteItem(p, it); return it; };
  const w = add({ slot: 'weapon', type: 'axe', r: 4, L: 30 }); w.emp = 3;
  w.mods = [{ id: 'blind', t: 3 }, { id: 'fire', t: 2 }];
  add({ slot: 'weapon', type: 'dagger', r: 3, L: 28 });
  for (const t of ['sword', 'sword', 'sword', 'bow', 'spear', 'hammer', 'staff', 'knuckles']) add({ slot: 'weapon', type: t, r: t === 'sword' ? 2 : 1 + (t.length % 3), L: 26 });
  for (const s of ['helm', 'chest', 'gloves', 'boots']) add({ slot: s, r: 2 + (s.length % 3), L: 29 });
  const set = Object.keys(SETS)[0];
  for (const s of ['helm', 'chest']) add({ slot: s, set, r: 3, L: 27 });
  for (let i = 0; i < 3; i++) add({ slot: 'gloves', r: 1, L: 20 + i });
  for (const c of ['whetstone', 'oldcoin', 'idol', 'clover', 'phoenix', 'magnet']) add({ slot: 'charm', type: c, r: 1 + (c.length % 4), L: 25 });
  for (const s of ['critical', 'meteor', 'zap', 'haste']) add({ slot: 'skill', type: s, r: 1 + (s.length % 4), L: 25 });
  for (let i = 0; i < 14; i++) add({ L: 20 + (i % 9), r: [0, 1, 0, 2, 1, 3, 0, 1, 2, 0, 4, 1, 0, 2][i] });
  p.equip.weapon = w.id;
  G.equipBest();
  p.equip.offhand = p.items.find(i => i.slot === 'weapon' && i.type === 'dagger').id;
  p.equip.charm2 = null;
  // bestiary: most of the registered roster
  let k = 0;
  for (const [id, d] of Object.entries(ENEMIES)) { if (d.object && id !== 'goldgoblin') continue; if (k++ % 4 !== 3) p.bestiary[id] = 3 + (k * 37) % 400; }
  p.seen.sp.goldgoblin = 1;
  p.tokens[set] = 4;
  G.recalc();
  G.events.length = 0;
  return p;
}

const tapReveal = () => A.regions.filter(r => r.onTap && r.w === A.W && r.h === A.H).at(-1)?.onTap();
A.demos ||= {};
Object.assign(A.demos, {
  'c-forge': ({ G }) => { rich(G); A.tab = 'forge'; forge.sub = 'forge'; forge.mode = 'forge'; G.profile.meta.forgeGift = 1; },
  'c-merge': ({ G }) => { rich(G); A.tab = 'forge'; forge.mode = 'merge'; G.profile.meta.forgeGift = 1; },
  'c-scrap': ({ G }) => { rich(G); A.tab = 'forge'; forge.mode = 'scrap'; forge.scrap = 'sacrifice'; G.profile.meta.forgeGift = 1; G.profile.items.filter(i => i.r <= 1 && !G.isEquipped(i.id)).slice(0, 6).forEach(i => forge.sac.add(i.id)); },
  'c-sets': ({ G }) => { rich(G); A.tab = 'forge'; forge.mode = 'sets'; G.profile.meta.forgeGift = 1; },
  'c-workshop': ({ G }) => {
    const p = rich(G); A.tab = 'forge'; forge.sub = 'workshop'; p.meta.forgeGift = 1;
    p.workshop = { resilience: 1, lucky: 2, dualwield: 1 }; p.gold = 52000; p.shards = 900;
    Object.assign(p.track, { hits: 1240, weapons: 21, armor: 37, chests: 13, gemsEarned: 64 }); p.stats.parries = 8;
    G.recalc();
  },
  'c-shop': ({ G }) => { rich(G); A.tab = 'shop'; G.profile.seen.ch.key = 1; G.profile.seen.ch.lockpick = 1; },
  'c-gear': ({ G }) => { rich(G); A.tab = 'gear'; gear.sub = 'items'; },
  'c-hand': ({ G }) => { rich(G); A.tab = 'gear'; gear.pick = G.profile.items.find(i => i.slot === 'weapon' && i.r === 3).id; A.modal = 'handpick'; },
  'c-skills': ({ G }) => { rich(G); A.tab = 'gear'; gear.sub = 'skills'; },
  'c-trophy': ({ G }) => { rich(G); A.tab = 'gear'; openJournal('trophy'); },
  'c-bestiary': ({ G }) => { rich(G); A.tab = 'gear'; openJournal('beasts'); },
  'c-book': ({ G }) => { rich(G); A.tab = 'gear'; openJournal('book'); },
  'c-stats': ({ G }) => { rich(G); A.tab = 'gear'; openJournal('stats'); },
  'c-reveal': ({ G }) => { rich(G); A.tab = 'shop'; const it = makeItem(G.profile, G.rng, { slot: 'weapon', type: 'sword', r: 4, L: 31 }); G.profile.items.push(it); reveal('chest', { items: [it], best: it, n: 1, title: 'GOLD CHEST', odds: [0, 35, 45, 15, 4.5, 0.5] }); RV.phase = 'card'; RV.cardT = A.t - 1; RV.t0 = A.t - 2; },
  'c-reforge': ({ G }) => { rich(G); A.tab = 'forge'; G.profile.meta.forgeGift = 1; const w = G.item(G.profile.equip.weapon); F.reforgeOffer(G, w.id, 1); A.modal = 'reforge'; },
  // fuzz: thousands of random taps over the meta screens and modals (errors → body[data-error])
  'c-fuzz': ({ G, render }) => {
    rich(G);
    G.profile.gold = 1e9; G.profile.gems = 5000; G.profile.shards = 1e6; G.profile.stock.lockpick = 5; G.profile.stock.core = 5;
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const tabs = ['gear', 'forge', 'shop'];
    let n = 0;
    window.prompt = () => null; window.confirm = () => false;
    try {
      for (let i = 0; i < 4000; i++) {
        if (i % 60 === 0) { A.modal = null; A.tab = tabs[Math.floor(rnd() * tabs.length)]; }
        A.t += 0.05;
        render();
        const regs = A.regions.filter(r => r.onTap && r.w > 0 && r.h > 0);
        const r = regs[Math.floor(rnd() * regs.length)];
        if (r && !(r.y < A.L.FIELD && r.x < 20)) { r.onTap(r.x + rnd() * r.w, r.y + rnd() * r.h); n++; } // never the settings cog (prompt/confirm)
        if (A.modal === 'settings') A.modal = null;
        if (!tabs.includes(A.tab)) A.tab = tabs[0];
        if (rnd() < 0.05) { const d = A.regions.find(q => q.onDrag); d?.onDrag(rnd() * 40 - 20); }
      }
      document.body.setAttribute('data-fuzz', `ok ${n} taps, ${G.profile.items.length} items`);
    } catch (e) { document.body.setAttribute('data-error', 'fuzz: ' + e.message + ' ' + (e.stack || '').split('\n')[1]); }
    A.modal = null;
  },
  // capture: buy a gold chest → roulette → card → open-all fan
  'c-chest': ({ G }) => {
    rich(G); A.tab = 'shop'; G.profile.seen.ch.key = 1;
    A.capHook = f => {
      if (f === 20) {
        let res = null;
        for (let i = 0; i < 40 && !(res && res.best && res.best.r >= 4); i++) { G.profile.gold = 1e6; res = openChest(G, 'gold'); }
        reveal('chest', { ...res, n: 1, odds: [0, 35, 45, 15, 4.5, 0.5], title: 'GOLD CHEST' });
      }
      if (f === 250) tapReveal();
      if (f === 300) { G.profile.gold = 1e6; const r = openAll(G, 'wood', {}, 18); reveal('chest', { ...r, odds: [60, 30, 8, 2, 0, 0], fast: true, title: `OPENING ${r.n} WOOD CHESTS` }); }
      if (f === 420) tapReveal();
    };
  },
});
