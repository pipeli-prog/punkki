// Meta effects inside the sim: extra mods/charms/skins, candies, sacrifice pools, workshop upgrades, dual wield,
// and the lifetime counters (achievements, gates, bestiary, collection). Hooks: data/registry.js (onSim,
// registerStatHook, HOOKS) — the core files only call them.
import { registerMod, registerCharm, onSim, registerStatHook, HOOKS } from '../data/registry.js';
import { WEAPONS, CHARMS, MODS } from '../data/items.js';
import { DROPS, PLAYER, SCALE, COMBAT } from '../data/balance.js';
import { ENEMIES } from '../data/enemies.js';
import * as C from '../sim/combat.js';
import { weaponD, salvageValue, itemName } from '../sim/loot.js';
import { EXTRA_MODS, EXTRA_CHARMS, CAPS, WEAPON_SKINS, CANDIES, SACRIFICE, TAB_UNLOCK } from './data.js';
import { WORKSHOP, wt } from './workshop.js';
import { track, trackMax, grant, normKeys, candyBonus } from './state.js';

// ---------- registration ----------
for (const [id, m] of Object.entries(EXTRA_MODS)) registerMod(id, { ...m, pool: m.stat, stat: 'm_' + id });
for (const [id, c] of Object.entries(EXTRA_CHARMS)) registerCharm(id, c);
MODS.keen.name = 'Crit';
for (const [t, names] of Object.entries(WEAPON_SKINS)) if (WEAPONS[t]) WEAPONS[t].skins = names;
DROPS.skillChance = 0.05;
DROPS.offhandPenalty = 0.75;

const EXTRA = new Set(Object.keys(EXTRA_MODS));
const CUSTOM = Object.keys(CAPS).filter(k => k.startsWith('m_'));

// ---------- stats ----------
registerStatHook((s, pr, eq) => {
  for (const id of EXTRA) delete s['m_' + id]; // core stats.js summed these under their meta key; recomputed below
  for (const k of CUSTOM) s[k] = 0;
  s.discount = 0;
  for (const it of Object.values(eq)) if (it) for (const m of it.mods || []) if (EXTRA.has(m.id)) s[MODS[m.id].pool] += MODS[m.id].v[m.t];
  // 2nd charm (different type only) + charm stats that are not core pools
  if (eq.charm?.type === 'idol') s.discount += CHARMS.idol.v[eq.charm.r];
  if (eq.charm2 && wt(pr, 'charm2') && eq.charm2.type !== eq.charm?.type) { const c = CHARMS[eq.charm2.type]; s[c.stat] = (s[c.stat] || 0) + c.v[eq.charm2.r]; }
  // candies (+1% each, cap 25)
  for (const [k, c] of Object.entries(CANDIES)) s[c.stat] = (s[c.stat] || 0) + candyBonus(pr, k);
  // sacrifice pools
  s.baseDmgPct = (s.baseDmgPct || 0) + (pr.sacrifice?.dmg || 0);
  s.hpPct += pr.sacrifice?.hp || 0;
  // workshop
  s.secretChance = 0.015;
  for (const w of WORKSHOP) { const t = wt(pr, w.id); if (t && w.eff) w.eff(s, t); }
  for (const [k, cap] of Object.entries(CAPS)) if (s[k] > cap) s[k] = cap;
});

// Off-hand weapon (Dual Wield): 75% damage, its own cooldown, strikes when the main hand is recharging.
registerStatHook((s, pr, eq) => {
  const off = eq.offhand;
  s.off = null;
  if (!off || !wt(pr, 'dualwield') || off.slot !== 'weapon' || off.id === eq.weapon?.id) return;
  const ow = WEAPONS[off.type];
  const mult = (1 + PLAYER.perLevel * (pr.level - 1)) * (1 + (s.baseDmgPct || 0));
  s.off = { it: off, wt: ow, D: weaponD(off) * mult * DROPS.offhandPenalty, cd: ow.cd * (1 - Math.min(0.6, s.wcd + s.allCd)) };
}, 'post');

HOOKS.offhand = (G, e) => {
  const p = G.p, o = G.st.off;
  if (!o || (p.offReady || 0) > G.time || p.lockWeapon > 0) return false;
  p.offReady = G.time + o.cd;
  const crit = G.rng() < G.st.critChance + (o.wt.crit || 0);
  C.dealDamage(G, e, o.D, { kind: 'hit', crit, weapon: true, offhand: true });
  if (o.wt.stun && !e.dead) C.stun(G, e, o.wt.stun);
  if (o.wt.cleave) for (const n of C.neighbours(G, e)) C.dealDamage(G, n, o.D * o.wt.cleave, { kind: 'hit', weapon: true, offhand: true });
  if (!e.dead) HOOKS.hit?.(G, e);
  G.emit('swing', { uid: e.uid, off: true });
  return true;
};

// ---------- combat hooks ----------
HOOKS.hit = (G, e) => {
  const st = G.st, p = G.p;
  if (e.dead) return;
  if (st.m_blind && G.rng() < st.m_blind) { e.st.blind = 1; G.emit('status', { uid: e.uid, text: 'BLIND' }); }
  if (st.m_maim && G.rng() < st.m_maim) { e.st.weak = Math.max(e.st.weak || 0, 3); }
  if (st.m_siphon) for (let i = 0; i < 4; i++) if (p.skillCd[i] > 0) p.skillCd[i] = Math.max(0, p.skillCd[i] - st.m_siphon);
  if (st.m_cleave) for (const o of C.fighters(G)) if (o !== e) C.dealDamage(G, o, st.D * st.m_cleave, { kind: 'chain' });
};

const prevDmg = HOOKS.dmg;
HOOKS.dmg = (G, e, o) => {
  let m = prevDmg ? prevDmg(G, e, o) : 1;
  const st = G.st;
  if (st.m_pierce && (e.affix === 'armored' || e.guarded || e.st.bubble)) m *= 1 + st.m_pierce;
  if (st.m_duelist && C.fighters(G).length === 1) m *= 1 + st.m_duelist;
  if (st.m_berserk && G.p.hp < st.maxHp * 0.4) m *= 1 + st.m_berserk;
  return m;
};

HOOKS.hurt = (G, e, raw, kind = {}) => {
  const st = G.st, p = G.p;
  if (e && e.st?.blind) { e.st.blind = 0; G.emit('status', { uid: e.uid, text: 'MISS' }); return 0; }
  if (st.m_deflect && e && !e.dead && G.rng() < st.m_deflect) {
    G.emit('status', { uid: e.uid, text: 'DEFLECT' });
    C.dealDamage(G, e, st.D * 0.5, { kind: 'reflect' });
    return 0;
  }
  if (st.m_resil && (kind.heavy || kind.unblockable || kind.poison)) raw *= 1 - st.m_resil;
  const nano = wt(G.profile, 'nano');
  if (nano && p.charges <= 0) raw *= 1 - [0, 0.1, 0.25][nano];
  if (st.m_ironclad) raw = Math.min(raw, st.maxHp * st.m_ironclad / Math.max(0.1, (1 - st.drTotal) * (1 + st.taken)));
  if (st.m_focus) for (let i = 0; i < 4; i++) if (p.skillCd[i] > 0) p.skillCd[i] = Math.max(0, p.skillCd[i] - st.m_focus);
  return raw;
};

// skills: tier = best rarity of an owned skill item; owned = level unlock or an item
let tierCache = { items: null, n: -1, map: {} };
function skillTiers(pr) {
  if (tierCache.items !== pr.items || tierCache.n !== pr.items.length || tierCache.ver !== pr.track?.forgeOps) {
    const map = {};
    for (const it of pr.items) if (it.slot === 'skill') map[it.type] = Math.max(map[it.type] ?? -1, it.r);
    tierCache = { items: pr.items, n: pr.items.length, ver: pr.track?.forgeOps, map };
  }
  return tierCache.map;
}
export const skillTier = (pr, id) => Math.max(0, skillTiers(pr)[id] ?? 0);
export const skillOwned = (pr, id, SK) => pr.level >= (SK[id]?.unlock ?? 99) || (skillTiers(pr)[id] ?? -1) >= 0;
HOOKS.skillTier = (G, id) => skillTier(G.profile, id);
import { SKILLS } from '../data/skills.js';
HOOKS.skillOwned = (G, id) => skillOwned(G.profile, id, SKILLS);

// ---------- event listeners: behaviours + lifetime counters ----------
let pendingSalv = { n: 0, shards: 0 };
// collection + counters for a newly found item (drops, chests, crafting)
export function noteItem(pr, it) {
  track(pr, 'items');
  if (it.slot === 'weapon') { track(pr, 'weapons'); pr.seen.w[it.type] = Math.max(pr.seen.w[it.type] || 0, it.r + 1); }
  else if (it.slot === 'charm') pr.seen.c[it.type] = Math.max(pr.seen.c[it.type] || 0, it.r + 1);
  else if (it.slot === 'skill') pr.seen.sk[it.type] = Math.max(pr.seen.sk[it.type] || 0, it.r + 1);
  else { track(pr, 'armor'); if (it.set) pr.seen.s[it.set + ':' + it.slot] = 1; }
  for (const m of it.mods || []) pr.seen.m[m.id] = Math.max(pr.seen.m[m.id] || 0, m.t + 1);
  if (it.r >= 5) track(pr, 'mythics');
}
const isSpecial = e => e && (e.def?.special || e.id === 'goldgoblin' || e.def?.secret);

onSim((G, ev) => {
  const pr = G.profile;
  switch (ev.type) {
    case 'gold': track(pr, 'goldEarned', ev.n); break;
    case 'swing': if (!ev.off) track(pr, 'hits'); break;
    case 'skill': track(pr, 'skills'); break;
    case 'frenzy': break;
    case 'tapobj': { const e = G.enemies.find(x => x.uid === ev.uid); if (e?.id === 'goldgoblin' && !(e.secret || e.evObj)) track(pr, 'goblinTaps'); break; } // the modes pack counts its own secrets
    case 'spawn': {
      const e = ev.e;
      if (!e || e.object) { if (isSpecial(e)) { track(pr, 'specials'); (pr.seen.sp ||= {})[e.id] = 1; } break; }
      const st = G.st;
      if (st.m_intim) { const k = 1 - st.m_intim * (e.boss || e.mini ? 0.5 : 1); e.hp *= k; e.hpMax *= k; }
      // Shiny Hunter: every N non-boss kills the next normal spawn is a ⭐ legend (10× HP, big rewards)
      const sh = wt(pr, 'shiny');
      if (sh && !e.boss && !e.mini && !e.minion && !e.elite && G.run?.type === 'fight' && (pr.meta.shinyKills || 0) >= (sh >= 2 ? 500 : 1000)) {
        pr.meta.shinyKills = 0;
        e.shiny = true; e.elite = true; e.hp *= 10; e.hpMax *= 10;
        G.emit('toast', { icon: 'star', text: 'A SHINY LEGEND APPEARS!', pri: 5, col: '#ffe58a' });
      }
      break;
    }
    case 'kill': {
      const e = ev.e;
      if (!e || ev.object) { if (e?.id === 'goldgoblin' || isSpecial(e)) (pr.bestiary[e.id] = (pr.bestiary[e.id] || 0) + 1); break; }
      if (ev.poof && !e.boss && !e.mini) break;
      pr.bestiary[e.id] = (pr.bestiary[e.id] || 0) + 1;
      if (e.minion || e.noReward) break;
      if (e.elite) track(pr, 'elites');
      if (e.variant === 'rare' || e.rarity === 'rare') track(pr, 'rareKills');
      if (e.variant === 'epic' || e.rarity === 'epic') track(pr, 'epicKills');
      if (/core/i.test(e.id) && e.boss) track(pr, 'coreKills');
      if (!e.boss && !e.mini) pr.meta.shinyKills = (pr.meta.shinyKills || 0) + 1;
      const st = G.st, d = G.d;
      if (st.m_explode) {
        const n = e.hpMax * st.m_explode;
        G.after(0.06, () => { for (const o of C.fighters(G)) C.dealDamage(G, o, Math.min(n, st.D * 6), { kind: 'chain' }); });
        G.emit('status', { uid: e.uid, text: 'BOOM', boom: true });
      }
      if (wt(pr, 'prospector') && G.rng() < 0.004) { grant(G, 'gems', 1, 'prospector'); G.emit('toast', { icon: 'gem', text: '+1 GEM (PROSPECTOR)', pri: 1 }); }
      if (e.shiny || e.variant === 'shiny') {
        track(pr, 'shinyKills');
        grant(G, 'gems', 10, 'shiny'); grant(G, 'shards', 40 + 6 * d, 'shiny');
        grant(G, 'candy:' + G.rng.pick(Object.keys(CANDIES)), 1, 'shiny');
        if (G.biome?.set) grant(G, 'token:' + (G.tokenSet?.() || G.biome.set), 1, 'shiny');
        G.emit('toast', { icon: 'star', text: 'SHINY! +10 GEMS +CANDY +TOKEN', pri: 4 });
      }
      if (e.boss) {
        grant(G, 'shards', Math.round(20 + 4 * d), 'boss');
        if ((G.run?.biome || 1) >= 2 && G.rng() < 0.2) { grant(G, 'core', 1, 'boss'); G.emit('toast', { icon: 'core', text: 'UNSTABLE CORE!', pri: 3 }); }
      } else if (e.mini) grant(G, 'shards', Math.round(8 + 2 * d), 'mini');
      break;
    }
    case 'room': {
      const p = G.p, st = G.st;
      if (ev.d && G.run?.mode !== 'rift') pr.meta.bestD = Math.max(pr.meta.bestD || 1, ev.d); // rifts run above your depth: they never raise it
      if (ev.rtype === 'event') track(pr, 'specials');
      if (ev.rtype === 'merchant') track(pr, 'merchants');
      if (st.m_vigor && p) C.healPlayer(G, st.maxHp * st.m_vigor, true);
      if (st.m_ward && p && G.rng() < st.m_ward) p.charges = Math.min(st.maxCharges + 1, p.charges + 1);
      pr.meta.roomParries = 0;
      break;
    }
    case 'parry': {
      trackMax(pr, 'parryStreak', pr.meta.roomParries = (pr.meta.roomParries || 0) + 1);
      const t = wt(pr, 'kparry');
      if (t) { const k = [0, 1.5, 3, 6][t]; for (const o of C.fighters(G)) C.dealDamage(G, o, G.st.D * k, { kind: 'reflect' }); G.emit('shockwave', { kind: 'parry' }); }
      break;
    }
    case 'block': {
      track(pr, 'blocks');
      const p = G.p, e = G.enemies.find(x => x.uid === ev.uid);
      if (ev.heavy && e && (e.boss || e.mini) && !wt(pr, 'titanium')) {
        p.lockBlock = Math.max(p.lockBlock || 0, 4); p.holding = false;
        track(pr, 'shieldBreaks');
        G.emit('toast', { icon: 'shield', text: 'SHIELD BROKEN 4 S', pri: 3, col: '#e04646' });
      }
      const t = wt(pr, 'koverload');
      if (t && p.charges <= 0) {
        const k = [0, 2, 4, 8][t], stun = [0, 0, 0.3, 0.6][t];
        for (const o of C.fighters(G)) { C.dealDamage(G, o, G.st.D * k, { kind: 'reflect' }); if (stun) C.stun(G, o, stun); }
        G.emit('shockwave', { kind: 'overload' });
      }
      break;
    }
    case 'item': {
      const it = ev.item;
      if (!it) break;
      noteItem(pr, it);
      // auto-salvage threshold (Gear settings): plain items at or below the rarity turn into shards on pickup
      const th = pr.meta.autoSalv ?? -1;
      if (th >= 0 && it.r <= th && !it.set && it.slot !== 'skill' && !G.isEquipped?.(it.id) && G.salvage) {
        const v = G.salvage(it.id, true);
        if (v) { pendingSalv.n++; pendingSalv.shards += v; it.autoSalvaged = true; }
      }
      break;
    }
    case 'chest': {
      track(pr, 'chests');
      if (G.rng() < 0.25) { grant(G, 'lockpick', 1, 'treasure'); G.emit('toast', { icon: 'lockpick', text: '+1 LOCKPICK', pri: 2 }); }
      break;
    }
    case 'clear': case 'victory': case 'death': {
      if (pendingSalv.n) { G.emit('toast', { icon: 'shard', text: `AUTO-SALVAGED ${pendingSalv.n}: +${pendingSalv.shards} SHARDS`, pri: 1 }); pendingSalv = { n: 0, shards: 0 }; }
      if (ev.type === 'victory') track(pr, 'victories');
      if (ev.rtype === 'mini' && pr.stats.minis === 1 && !Object.keys(pr.workshop).length) G.emit('toast', { icon: 'cog', text: 'WORKSHOP UNLOCKED (FORGE TAB)', pri: 4 });
      normKeys(pr);
      break;
    }
    case 'level': {
      grant(G, 'keychest', 1, 'level', true);
      G.emit('toast', { icon: 'keychest', text: '+1 KEY CHEST (SHOP)', pri: 2 });
      for (const [tab, u] of Object.entries(TAB_UNLOCK)) if (ev.level === u.level) G.emit('toast', { icon: tab === 'shop' ? 'coin' : 'hammer', text: `${tab.toUpperCase()} UNLOCKED!`, pri: 4 }), G.emit('unlock', { tab });
      break;
    }
    case 'save': { normKeys(pr); const q = pr.equip; if (q.offhand && q.offhand === q.weapon) q.offhand = null; if (q.charm2 && q.charm2 === q.charm) q.charm2 = null; break; }
    // other packs' events (rifts, merchant, bounty board): counted when they exist
    // (rifts, merchant buys and bounty cards are counted by the modes pack itself: track.rifts/merchantBuys/bounties)
  }
});
