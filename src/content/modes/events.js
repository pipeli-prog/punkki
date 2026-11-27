// Events (❓ rooms, DESIGN §11) + secret encounters inside fight rooms (§18) + the trapped treasure room.
// Non-combat events run in run.phase 'event' (drawn by view/events.js); the view starts minigames and reports
// back with eventAct(G, action, payload). Object events (goblin, willow) and fights (adventurer, mirror) use the
// normal fight phase. Every reward is linear in depth (goldUnit / xpUnit), never exponential.
import { registerRoomType, onSim } from '../../data/registry.js';
import { registerEnemies, ENEMIES, AFFIXES } from '../../data/enemies.js';
import { BOONS, BOON_RARITY } from '../../data/boons.js';
import { SCALE } from '../../data/balance.js';
import { RUNFLOW } from '../../sim/runflow.js';
import * as C from '../../sim/combat.js';
import { M, ws, goldUnit, giveItem, giveGold, giveGems, grant, giveCur, track } from './common.js';
import { CURSES } from './boons.js';
import { lockpickReward, conduitReward } from './rewards.js';
import { addConsumable, CONSUMABLE_IDS } from './belt.js';

// w = weight for a random ❓ door; minRoom; biome = only in biome runs; kind: 'phase' (dialog/minigame) | 'room'
export const EVENTS = {
  goblin: { name: 'Golden Goblin', icon: 'goblin', w: 3, kind: 'room', desc: 'Tap it fast before it flees!' },
  willow: { name: 'Wisdom Willow', icon: 'e_willow', w: 3, kind: 'room', desc: 'Tap the old tree for wisdom (XP).' },
  gambler: { name: 'The Gambler', icon: 'e_gambler', w: 2, kind: 'phase', desc: 'Double or nothing, three cups, max 3 rounds.' },
  fountain: { name: 'Fountain', icon: 'fountain', w: 2, kind: 'phase', desc: 'Drink to heal 50%, or offer 20% HP for a boon.' },
  lockpick: { name: 'Lockpick Chest', icon: 'e_lock', w: 2, kind: 'phase', desc: 'Watch the pins, repeat them. Bigger = better.' },
  altar: { name: 'Cursed Altar', icon: 'e_altar', w: 1.5, kind: 'phase', biome: true, minRoom: 2, desc: 'A curse for this biome buys a legendary boon.' },
  rocks: { name: 'Falling Rocks', icon: 'e_rocks', w: 2, kind: 'phase', desc: 'Smash the rocks before they land!' },
  adventurer: { name: 'Lost Adventurer', icon: 'e_adv', w: 2, kind: 'room', minRoom: 2, desc: 'Free him while his captors attack.' },
  mirror: { name: 'The Mirror', icon: 'e_mirror', w: 1.5, kind: 'room', minRoom: 3, desc: 'Fight a copy of yourself. Big reward.' },
  conduit: { name: 'Conduit Core', icon: 'e_core', w: 1.5, kind: 'phase', desc: 'Time the rings. 12 rounds, rising rewards.' },
};
export const xpUnit = d => 6 + d * 1.6;          // linear XP unit for events
export const slowmoExtra = pr => 3 * ws(pr, 'slowmo');

function pickEvent(G, room) {
  const run = G.run, seen = run.evSeen ||= [];
  const ok = Object.entries(EVENTS).filter(([id, e]) => (!e.biome || run.mode === 'biome') && room >= (e.minRoom || 0) && !seen.includes(id));
  const [id] = G.rng.weighted(ok.length ? ok : Object.entries(EVENTS).filter(([id]) => id !== 'altar'), ([, e]) => e.w);
  return id;
}

// ---- enemies / objects used by events
registerEnemies({
  willow: { name: 'Wisdom Willow', sprite: 'willow', object: true, taps: 99999, entrance: 'thud', enterDur: 0.8, secret: true, special: true, noBars: true, tip: 'Tap for wisdom before it withdraws.',
    tapPower(G, e) { tapReward(G, e, 'xp'); return 0; },
    objStep(G, e, dt) { fleeStep(G, e, dt); } },
  gamblerkid: { name: 'The Gambler', sprite: 'gambler', object: true, taps: 99999, entrance: 'peek', enterDur: 0.9, secret: true, special: true, noBars: true, tip: 'Every 10 taps he drops a gamble chest.',
    tapPower(G, e) { tapReward(G, e, 'gamble'); return 0; },
    objStep(G, e, dt) { fleeStep(G, e, dt); e.x = 0.5 + Math.sin((G.time - e.born) * 1.2) * 0.25; } },
  adventurer: { name: 'Lost Adventurer', sprite: 'adventurer', object: true, taps: 14, entrance: 'thud', enterDur: 0.6, noBars: true, tip: 'Tap his chains to free him.',
    onTapKill(G, e) { const lines = []; giveItem(G, { slot: 'charm', r: Math.min(5, 1 + Math.floor(G.rng() * 2.2) + (G.st.luck > 0.2 ? 1 : 0)) }, lines); G.emit('rescued', { uid: e.uid }); G.emit('toast', { icon: 'charm', text: 'RESCUED! HE GIVES YOU A CHARM', pri: 4, color: lines[0]?.item?.r }); } },
  mirror: { name: 'Mirror Self', sprite: 'mirror', big: true, hp: 1, atk: 1, interval: 2.4, entrance: 'flicker', enterDur: 0.9, tip: 'It fights like you do. Parry its Mirror Strike.',
    heavy: { name: 'MIRROR STRIKE', every: 3, windup: 1.4, mult: 2.2 } },
});

function fleeStep(G, e, dt) {
  e.flee -= dt;
  if (e.flee <= 0 && !e.dead) { e.dead = true; G.emit('flee', { uid: e.uid, e }); }
}
// Secret/event tap rewards: × (1 + 0.4·taps) of a base, paid 0.4·base per tap + base when it leaves.
function tapReward(G, e, kind) {
  const p = G.p;
  p.jabs = p.jabs.filter(t => G.time - t < 1);
  if (p.jabs.length >= 12) { e.tapCount--; return; }
  p.jabs.push(G.time);
  if (kind === 'xp') G.gainXp(xpUnit(G.d) * 0.2 * (e.rewardK || 1)); // total = base × (1 + 0.4·taps), base = 0.5 xpUnit
  if (kind === 'gamble' && e.tapCount % 10 === 0) { grant(G, 'gamble', 1, 'gambler'); G.emit('toast', { icon: 'chestSmall', text: '+1 GAMBLE CHEST', pri: 2 }); G.emit('gamblechest', { uid: e.uid }); }
}
onSim((G, ev) => {
  if (ev.type === 'flee' || (ev.type === 'kill' && ev.object)) {
    const e = ev.e; if (!e || e.paid) return;
    if (e.id === 'goldgoblin') { e.paid = true; G.gainGold(SCALE.enemyGold(G.d) * (G.biome.goblinGold || 14) / 14 * 12 * (e.rewardK || 1), e); }
    if (e.id === 'willow') { e.paid = true; G.gainXp(xpUnit(G.d) * 0.5 * (e.rewardK || 1)); }
  }
  if (ev.type === 'tapobj') { const e = G.enemies.find(x => x.uid === ev.uid); if (e?.secret || e?.evObj) track(G.profile, e.id === 'goldgoblin' ? 'goblinTaps' : 'secretTaps'); }
  if (ev.type === 'spawn') onSpawn(G, ev.e);
  if (ev.type === 'chest' && G.run && G.rng() < 0.3) addConsumable(G, G.rng.pick(CONSUMABLE_IDS));
  if (ev.type === 'kill' && ev.e?.trap && G.run) { G.emit('toast', { icon: 'eliteSkull', text: "IT'S A TRAP!", pri: 4, col: '#e04646' }); giveItem(G, { r: Math.min(5, 2 + (G.rng() < 0.3 ? 1 : 0)) }); }
  if (ev.type === 'kill' && ev.e?.id === 'mirror' && !ev.poof) {
    const lines = [];
    giveItem(G, { slot: 'weapon', type: G.st.wtype === 'knuckles' && G.st.weapon.fists ? undefined : G.st.wtype, r: Math.min(5, 3 + (G.rng() < 0.25 ? 1 : 0)) }, lines);
    giveGems(G, 3, lines);
    G.emit('toast', { icon: 'star', text: 'THE MIRROR SHATTERS: +3 GEMS', pri: 4 });
  }
});

function onSpawn(G, e) {
  const run = G.run;
  if (!e || !run) return;
  if (e.id === 'goldgoblin' || e.id === 'willow' || e.id === 'gamblerkid') {
    const secret = run.secretPending === e.id;
    if (secret) { run.secretPending = null; e.secret = true; G.emit('secret', { uid: e.uid, id: e.id }); }
    else e.evObj = true;
    e.flee = e.fleeMax = (secret ? 5 : 8) + slowmoExtra(G.profile);
    e.rewardK = secret ? 1 : 1.6;
  }
  if (e.id === 'mirror') {
    // a copy of your build: HP ≈ 14 of your weapon hits, hits like an elite of this depth, your speed
    e.hpMax = e.hp = G.st.D * 14 * (1 + G.st.critChance);
    e.atk = Math.max(SCALE.enemyAtk(G.d) * 1.6, G.st.maxHp * 0.07);
    e.interval = Math.max(1.6, Math.min(3, G.st.cd * 2.2));
    e.elite = true; e.affix = null; e.mirror = true;
  }
  if (e.id === 'chest' && run.type === 'trap') { e.trap = true; }
  if (e.id === 'adventurer') e.flee = 0;
}

// ---- room types
registerRoomType('event', {
  compose(G, { room, wave }) {
    const run = G.run;
    run.ev ||= pickEvent(G, room);
    (run.evSeen ||= []).push(run.ev);
    M(G.profile).seen.events[run.ev] = 1;
    run.evs = { step: 'intro' };
    switch (run.ev) {
      case 'goblin': return [[{ id: 'goldgoblin', pref: [0.5, 0.55] }]];
      case 'willow': return [[{ id: 'willow', pref: [0.5, 0.45] }]];
      case 'adventurer': return [[{ id: 'adventurer', pref: [0.5, 0.35] }, ...wave(3)]];
      case 'mirror': return [[{ id: 'mirror', pref: [0.5, 0.4] }]];
      default: return [];
    }
  },
  onIntroEnd(G) {
    const run = G.run;
    if (EVENTS[run.ev]?.kind === 'phase') { run.phase = 'event'; G.emit('event', { ev: run.ev }); }
    else { run.phase = 'fight'; G.spawnWave(0); }
  },
});
registerRoomType('trap', {
  compose(G, { wave, rng, biome }) {
    const id = rng.pick(biome.elites || Object.keys(ENEMIES).filter(k => ENEMIES[k].hp && !ENEMIES[k].object && !ENEMIES[k].boss && !ENEMIES[k].mini));
    return [[{ id: 'chest', pref: [0.5, 0.55] }], [{ id, elite: true, affix: rng.pick(Object.keys(AFFIXES)), pref: [0.5, 0.42] }, ...wave(3)]];
  },
});

// ---- secret encounters inside fight rooms (1.5%, Secret Finder 2.5/3.5/5%)
export const secretChance = pr => [0.015, 0.025, 0.035, 0.05][Math.min(3, ws(pr, 'secret'))];
RUNFLOW.hooks.enter.push((G, room, type) => {
  const run = G.run;
  if (type !== 'fight' || !run.waves.length || run.forceSecret === false) return;
  const forced = run.forceSecret || G.forceSecretNextRoom;
  if (!forced && G.rng() >= secretChance(G.profile)) return;
  G.forceSecretNextRoom = false; run.forceSecret = null;
  const id = typeof forced === 'string' ? forced : G.rng.pick(['goldgoblin', 'willow', 'gamblerkid']);
  run.secretPending = id;
  run.waves[0].push({ id, pref: [0.5, 0.18] });
});

// ---- phase events: actions from the view
const done = G => { const run = G.run; run.evs.step = 'done'; run.roomTimes.push({ room: run.room, type: run.type, t: run.roomTime }); G.profile.stats.rooms++; G.makeDoors(); };
export const gamblerStakes = G => { const g = G.profile.gold, u = goldUnit(G.d); return [Math.max(10, Math.round(Math.min(g * 0.1, u * 40))), Math.max(20, Math.round(Math.min(g * 0.25, u * 120)))]; };

export function eventAct(G, act, arg) {
  const run = G.run;
  if (!run || run.phase !== 'event') return false;
  const evs = run.evs ||= { step: 'intro' }, lines = evs.lines = [];
  switch (act) {
    case 'leave': done(G); return true;
    // fountain
    case 'drink': C.healPlayer(G, G.st.maxHp * 0.5); G.emit('fountain', { heal: true }); done(G); return true;
    case 'offer': {
      G.p.hp = Math.max(1, G.p.hp - G.st.maxHp * 0.2); G.emit('phit', { n: G.st.maxHp * 0.2, dot: true }); G.emit('fountain', { offer: true });
      run.roomTimes.push({ room: run.room, type: run.type, t: run.roomTime });
      G.offerBoons('fountain'); return true;
    }
    // altar: a curse for the rest of the biome, then pick 1 of 3 legendary boons
    case 'curse': {
      const left = CURSES.filter(c => !run.boons[c]);
      const curse = G.rng.pick(left.length ? left : CURSES);
      run.boons[curse] = 1; G.recalc();
      G.emit('curse', { id: curse });
      const owned = run.boons;
      const pool = r => BOONS.filter(b => b.r === r && !b.curse && !b.needs && (owned[b.id] || 0) < (b.max ?? BOON_RARITY[b.r].max));
      const offers = G.rng.shuffle([...pool(4)]).slice(0, 3);
      for (const b of G.rng.shuffle([...pool(3)])) if (offers.length < 3) offers.push(b);
      run.roomTimes.push({ room: run.room, type: run.type, t: run.roomTime });
      run.offers = offers.map(b => b.id); run.offerReason = 'altar'; run.phase = 'boon';
      G.emit('boons', { reason: 'altar' });
      return true;
    }
    // gambler: take the stake now, the cups minigame decides
    case 'bet': {
      const stake = gamblerStakes(G)[arg ? 1 : 0];
      if (G.profile.gold < stake) return false;
      G.profile.gold -= stake; evs.stake = stake; evs.step = 'cups';
      return true;
    }
    case 'cups': { if (arg.payout > 0) giveGold(G, arg.payout, lines); track(G.profile, 'gambles'); evs.step = 'result'; return lines; }
    case 'lockpick': { lockpickReward(G, arg, lines); evs.step = 'result'; return lines; }
    case 'conduit': { conduitReward(G, arg, lines); evs.step = 'result'; return lines; }
    case 'rocks': {
      if (arg.landed) { const dmg = Math.min(G.p.hp - 1, G.st.maxHp * 0.06 * arg.landed); G.p.hp -= Math.max(0, dmg); G.emit('phit', { n: dmg, dot: true }); lines.push({ icon: 'heart', text: `-${Math.round(dmg)} HP (${arg.landed} HITS)`, col: '#e04646' }); }
      if (arg.smashed) giveGold(G, goldUnit(G.d) * 0.6 * arg.smashed, lines);
      if (!arg.landed) { giveItem(G, { r: Math.min(5, 2 + (G.rng() < 0.3 ? 1 : 0)) }, lines); addConsumable(G, G.rng.pick(CONSUMABLE_IDS), lines); }
      evs.step = 'result'; return lines;
    }
    case 'finish': done(G); return true;
  }
  return false;
}
void giveCur;
