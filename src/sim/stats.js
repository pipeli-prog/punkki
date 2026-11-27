// Player stats from gear, sets, boons and level. Every bonus feeds a named additive pool (DESIGN §2.4).
import { PLAYER, COMBAT, SCALE } from '../data/balance.js';
import { WEAPONS, CHARMS } from '../data/items.js';
import { SETS } from '../data/sets.js';
import { BOON_BY_ID } from '../data/boons.js';
import { STAT_HOOKS } from '../data/registry.js';
import { weaponD, armorHp, modValue, charmValue } from './loot.js';

export const FISTS = { id: 0, slot: 'weapon', type: 'knuckles', r: 0, L: 1, mods: [], fists: true };

export function equipped(profile) {
  const out = {};
  for (const [slot, id] of Object.entries(profile.equip)) out[slot] = id ? profile.items.find(i => i.id === id) || null : null;
  return out;
}

export function setCounts(profile) {
  const eq = equipped(profile), c = {};
  for (const s of ['helm', 'chest', 'gloves', 'boots']) if (eq[s]?.set) c[eq[s].set] = (c[eq[s].set] || 0) + 1;
  return c;
}

export function computeStats(profile, boons = {}) {
  const s = {
    dmgPct: 0, hpPct: 0, wcd: 0, scd: 0, allCd: 0, crit: 0, critDmg: 0, dr: 0, dodge: 0, goldPct: 0, xpPct: 0,
    jabPct: 0, burnChance: 0, freezeChance: 0, poisonChance: 0, stunChance: 0, lifesteal: 0, thorns: 0, regen: 0,
    vsNormal: 0, vsLow: 0, vsLow40: 0, bossDmg: 0, roomHeal: 0, luck: 0, charges: 0, spikedBlock: 0, revive: 0,
    adrenal: 0, killHeal: 0, momentum: 0, taken: 0, frenzyRate: 0, chain: 0, echo: 0, slow: 0, goldMult: 0, xpMult: 0,
    killCoin: 0, court: null, flags: {}, sets: {},
  };
  const eq = equipped(profile);
  const w = eq.weapon || FISTS;
  const wt = WEAPONS[w.type];
  let armor = 0;
  for (const slot of ['helm', 'chest', 'gloves', 'boots']) if (eq[slot]) armor += armorHp(eq[slot]);
  for (const it of Object.values(eq)) if (it) for (const m of it.mods) s[modsStat(m)] += modValue(m);
  if (eq.charm) s[CHARMS[eq.charm.type].stat] += charmValue(eq.charm);
  // sets
  const counts = setCounts(profile);
  for (const [id, n] of Object.entries(counts)) {
    const set = SETS[id];
    s.sets[id] = n;
    const k = n >= 4 ? 2 : 1;
    for (const slot of ['helm', 'chest', 'gloves', 'boots'])
      if (eq[slot]?.set === id) { const p = set.pieces[slot]; s[p.stat] = (s[p.stat] || 0) + p.v * k; }
    if (n >= 2) { s.killCoin += set.two.killCoin || 0; for (const [sk, sv] of Object.entries(set.two.stats || {})) s[sk] = (s[sk] || 0) + sv; if (set.two.flag) s.flags[set.two.flag] = 1; } // generic set bonuses: stats {}, flag 'name' (read by the set's pack)
    if (n >= 4 && set.full.flag) s.flags[set.full.flag] = 1;
    if (n >= 4) for (const [sk, sv] of Object.entries(set.full.stats || {})) s[sk] = (s[sk] || 0) + sv;
    if (n >= 4 && id === 'ratking') s.court = set.full;
  }
  // boons
  for (const [id, n] of Object.entries(boons)) {
    const b = BOON_BY_ID[id];
    if (!b) continue;
    for (const [k, v] of Object.entries(b.stats)) s[k] += v * n;
    if (b.flag) s.flags[b.flag] = n;
  }
  for (const h of STAT_HOOKS.pre) h(s, profile, eq); // meta: workshop, candies, sacrifice, 2nd charm (src/meta)
  const lv = 1 + PLAYER.perLevel * (profile.level - 1);
  for (const [sk, sv] of Object.entries(wt.add || {})) s[sk] = (s[sk] || 0) + sv; // unique weapon bonuses (pack B)
  s.weapon = w;
  s.wtype = w.type;
  s.wt = wt;
  s.D = (weaponD(w) + (s.baseDmg || 0)) * lv * (1 + (s.baseDmgPct || 0));
  const cdCut = Math.min(0.6, s.wcd + s.allCd);
  s.cd = wt.cd * (1 - cdCut);
  s.skillCdMult = (1 - Math.min(0.6, s.scd + s.allCd + (wt.skillCd || 0)));
  s.skillDmg = 1 + (wt.skillDmg || 0);
  s.maxHp = Math.round((PLAYER.baseHp + armor + (s.baseHp || 0)) * lv * (1 + s.hpPct));
  s.critChance = Math.min(1, COMBAT.baseCrit + (wt.crit || 0) + s.crit);
  s.critMult = COMBAT.critMult + s.critDmg;
  s.maxCharges = COMBAT.blockCharges + s.charges;
  s.drTotal = Math.min(COMBAT.drCap, s.dr);
  s.dodge = Math.min(0.5, s.dodge);
  s.armorHp = armor;
  for (const h of STAT_HOOKS.post) h(s, profile, eq);
  return s;
}

function modsStat(m) { return MODS_STAT[m.id]; }
import { MODS } from '../data/items.js';
const MODS_STAT = Object.fromEntries(Object.entries(MODS).map(([id, m]) => [id, m.stat]));
