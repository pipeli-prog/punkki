// Consumable belt (DESIGN §18): 3 slots of one-use items from merchants, events and treasure rooms.
// Also owns the modes combat hooks (HOOKS.modes*) that every timed effect of this pack feeds.
import { HOOKS, onSim } from '../../data/registry.js';
import { RUNFLOW } from '../../sim/runflow.js';
import * as C from '../../sim/combat.js';
import { M, priceScale, giveGold } from './common.js';
import { goldenGreedBonus, unbreakableCap } from './boons.js';

// r = rarity (merchant weights), price in gold (× priceScale), fight = only usable during a fight
export const CONSUMABLES = {
  bomb: { name: 'Bomb', icon: 'c_bomb', r: 1, price: 500, fight: true, desc: 'Blast every enemy for 6x your damage' },
  spice: { name: 'Spice', icon: 'c_spice', r: 1, price: 500, fight: true, buff: 'spice', t: 15, desc: 'Weapon cooldown halved for 15 s' },
  charge: { name: 'Shield Charge', icon: 'c_charge', r: 0, price: 200, desc: '+5 shield charges (they do not refill)' },
  brick: { name: 'Sharpening Brick', short: 'Sharp Brick', icon: 'c_brick', r: 0, price: 250, fight: true, buff: 'brick', t: 6, desc: 'Every hit crits for 6 s' },
  napalm: { name: 'Napalm', icon: 'c_napalm', r: 0, price: 250, fight: true, desc: 'Set every enemy ablaze until it dies' },
  frost: { name: 'Frostbite', icon: 'c_frost', r: 1, price: 500, fight: true, buff: 'frost', t: 15, desc: 'Enemies 50% slower, +20% damage taken, 15 s' },
  focus: { name: 'Focus', icon: 'c_focus', r: 2, price: 500, fight: true, buff: 'focus', t: 3, desc: 'Every tap is a weapon hit for 3 s' },
  totem: { name: 'Whirl Totem', icon: 'c_totem', r: 2, price: 500, fight: true, buff: 'whirl', t: 10, desc: 'Hits also strike every enemy (50%) for 10 s' },
  smart: { name: 'Smart Reset', icon: 'c_smart', r: 3, price: 1000, fight: true, desc: 'Reset all skills, your weapon and shield' },
  meat: { name: 'Meat', icon: 'c_meat', r: 0, price: 250, desc: 'Heal 50% HP' },
  sushi: { name: 'Sushi', icon: 'c_sushi', r: 1, price: 500, desc: 'Heal to full HP' },
};
export const CONSUMABLE_IDS = Object.keys(CONSUMABLES);
export const beltFree = pr => M(pr).belt.indexOf(null);

// Add to the belt; a full belt sells it for half its price.
export function addConsumable(G, id, lines) {
  const pr = G.profile, belt = M(pr).belt, c = CONSUMABLES[id];
  const i = belt.indexOf(null);
  if (i < 0) {
    const g = giveGold(G, c.price * priceScale(pr) * 0.5, null);
    G.emit('toast', { icon: c.icon, text: `BELT FULL: ${c.name.toUpperCase()} SOLD`, pri: 2 });
    lines?.push({ icon: c.icon, text: `${c.name.toUpperCase()} (SOLD ${g}G)`, col: '#c8c0c0' });
    return false;
  }
  belt[i] = id;
  G.emit('beltadd', { id, slot: i });
  G.emit('toast', { icon: c.icon, text: `${c.name.toUpperCase()} ON YOUR BELT`, pri: 2 });
  lines?.push({ icon: c.icon, text: c.name.toUpperCase(), col: '#ffd36a' });
  return true;
}

export function canUse(G, slot) {
  const id = M(G.profile).belt[slot], c = CONSUMABLES[id];
  if (!c || !G.run || G.p.dead) return false;
  const ph = G.run.phase;
  if (c.fight) return ph === 'fight' && C.fighters(G).length > 0;
  return !['dead', 'victory', 'walk', 'riftdone'].includes(ph);
}

export function useConsumable(G, slot) {
  if (!canUse(G, slot)) return false;
  const belt = M(G.profile).belt, id = belt[slot], c = CONSUMABLES[id], p = G.p, st = G.st;
  const foes = C.fighters(G);
  switch (id) {
    case 'bomb': for (const e of foes) C.dealDamage(G, e, st.D * 6, { kind: 'skill', breaks: true }); break;
    case 'charge': p.charges += 5; break;
    case 'napalm': for (const e of foes) { C.burn(G, e, 999); e.napalm = true; } break;
    case 'smart': p.skillCd = [0, 0, 0, 0]; p.cdLeft = 0; p.charges = Math.max(p.charges, st.maxCharges); p.rechargeT = 0; break;
    case 'meat': C.healPlayer(G, st.maxHp * 0.5); break;
    case 'sushi': C.healPlayer(G, st.maxHp); break;
  }
  if (c.buff) (p.buffs ||= {})[c.buff] = c.t;
  belt[slot] = null;
  G.emit('belt', { id, slot });
  G.emit('save', {});
  return true;
}

// ---- timed effects + the pack's combat hooks
const buff = (G, k) => (G.p?.buffs?.[k] || 0) > 0;
const heat = (G, k) => !!G.run?.ext?.heat?.includes?.(k);
RUNFLOW.hooks.step.push((G, dt) => {
  const b = G.p.buffs;
  if (b) for (const k in b) if (b[k] > 0) { b[k] -= dt; if (b[k] <= 0) G.emit('buffend', { buff: k }); }
});
HOOKS.modesCd = G => (buff(G, 'spice') ? 0.5 : 1) * (heat(G, 'sluggish') ? 1.5 : 1);
HOOKS.modesFocus = G => buff(G, 'focus');
HOOKS.modesCrit = G => buff(G, 'brick');
HOOKS.modesHit = (G, e, scale, depth) => {
  if (!buff(G, 'whirl') || depth > 0) return;
  for (const o of C.fighters(G)) if (o !== e) C.dealDamage(G, o, G.st.D * 0.5 * scale, { kind: 'chain' });
  G.emit('whirl', { uid: e.uid });
};
HOOKS.modesSpeed = (G, e) => (buff(G, 'frost') ? 0.5 : 1) * (e.speedMult || 1);
HOOKS.modesDmg = (G, e, o) => {
  let m = 1;
  if (buff(G, 'frost')) m *= 1.2;
  if (G.st.flags.goldengreed) m *= 1 + goldenGreedBonus(G);
  if (e.phased) return 0;
  if (o.weapon && heat(G, 'rust')) m *= 0.7;
  return m;
};
HOOKS.modesHurt = (G, e, raw) => {
  if (e && e.dmgMult) raw *= e.dmgMult;
  if (e && heat(G, 'berserker')) raw *= 1 + Math.min(0.8, 0.08 * (G.run.roomDead || 0));
  return unbreakableCap(G, raw);
};
onSim((G, ev) => {
  if (ev.type === 'kill' && G.run && !ev.object) G.run.roomDead = (G.run.roomDead || 0) + 1;
  if (ev.type === 'room' && G.run) G.run.roomDead = 0;
});
