// Item description lines (shared by the Gear card, Forge, Shop reveals and the Compendium).
import { RAMPS, WHITE } from '../../gfx/palette.js';
import { fmt } from '../../data/balance.js';
import { RARITIES, WEAPONS, CHARMS, MODS, TIERS, pct } from '../../data/items.js';
import { icon, text, textWidth, fitText } from '../kit.js';
import { SETS } from '../../data/sets.js';
import { SKILLS, SKILL_TIER_CD } from '../../data/skills.js';
import { weaponD, armorHp, charmValue, modValue, itemName } from '../../sim/loot.js';

const R = RAMPS;
export const TIER_COL = [R.W[2], R.M[3], R.B[3], R.V[3], R.G[3]];
// Mods read as icon + value (tier = colour + roman numeral): "+5% CRIT", not "KEEN II: +5% CRIT CHANCE".
export const MOD_ICON = { fire: 'flame', keen: 'critical', frost: 'freeze', venom: 'poison', hunter: 'sword', execu: 'execute',
  shock: 'zap', plunder: 'coin', leech: 'vampire', might: 'smash', vitality: 'heart', plated: 'shield', thorns: 'shield',
  regen: 'mend', greed: 'coin', wisdom: 'book', evasion: 'wing', spiked: 'shield' };
const SHORT = {
  fire: v => `${pct(v)} BURN`, keen: v => `+${pct(v)} CRIT`, frost: v => `${pct(v)} FREEZE`, venom: v => `${pct(v)} POISON`,
  hunter: v => `+${pct(v)} VS NORMAL`, execu: v => `+${pct(v)} VS LOW HP`, shock: v => `${pct(v)} STUN`, plunder: v => `+${pct(v)} GOLD`,
  leech: v => `${pct(v)} LIFESTEAL`, might: v => `+${pct(v)} DMG`, vitality: v => `+${pct(v)} HP`, plated: v => `+${pct(v)} ARMOR`,
  thorns: v => `${pct(v)} THORNS`, regen: v => `${pct(v, 1)} HP/S`, greed: v => `+${pct(v)} GOLD`, wisdom: v => `+${pct(v)} XP`,
  evasion: v => `+${pct(v)} DODGE`, spiked: v => `${pct(v)} BLOCK DMG`,
};
export const modIcon = id => MODS[id]?.icon || MOD_ICON[id] || 'star';
export const modShort = (m, v = modValue(m)) => (SHORT[m.id] ? SHORT[m.id](v) : MODS[m.id].desc(v)).toUpperCase();
export const modLine = m => modShort(m);
// one mod row: icon, value in tier colour, tier numeral at the right edge
export function modRow(m, x, y, w, o = {}) {
  const v = o.v ?? modValue(m);
  icon(modIcon(m.id), x + 4, y + 8, { outline: false });
  const tier = TIERS[m.t] || '';
  text(fitText(modShort(m, v), w - 14 - textWidth(tier)), x + 11, y, TIER_COL[m.t] || WHITE, { outline: false });
  text(tier, x + w, y, R.S[2], { align: 'right', outline: false });
}

export function itemKind(it) {
  if (it.set) return SETS[it.set].short.toUpperCase() + ' SET';
  if (it.slot === 'weapon') return WEAPONS[it.type].name.toUpperCase();
  if (it.slot === 'skill') return 'SKILL';
  return it.slot.toUpperCase();
}
export function mainStat(it) {
  if (it.slot === 'weapon') return `DMG ${fmt(weaponD(it))}  ${WEAPONS[it.type].cd}S`;
  if (it.slot === 'charm') return CHARMS[it.type].desc(charmValue(it)).toUpperCase();
  if (it.slot === 'skill') { const sk = SKILLS[it.type]; return `T${it.r}  ${Math.round(sk.cd * (1 - SKILL_TIER_CD * it.r))}S`; }
  return `HP +${fmt(armorHp(it))}`;
}
export function itemLines(it) {
  const lines = [];
  if (it.slot === 'weapon') {
    const w = WEAPONS[it.type];
    lines.push([`DMG ${fmt(weaponD(it))}   SPEED ${w.cd}S`, WHITE]);
    lines.push([w.trait.toUpperCase(), R.S[3]]);
  } else if (it.slot === 'charm') {
    lines.push([CHARMS[it.type].desc(charmValue(it)).toUpperCase(), R.G[3]]);
  } else if (it.slot === 'skill') {
    const sk = SKILLS[it.type];
    lines.push([sk.desc.toUpperCase(), R.G[3]]);
    lines.push([`TIER ${it.r}: CD ${Math.round(sk.cd * (1 - SKILL_TIER_CD * it.r))}S, MORE POWER`, R.S[3]]);
  } else {
    lines.push([`HP +${fmt(armorHp(it))}`, WHITE]);
    if (it.set) lines.push([SETS[it.set].pieces[it.slot].desc.toUpperCase(), R.V[3]]);
  }
  if (it.emp) lines.push([`EMPOWERED ${['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][it.emp]}: +${it.emp * 10}% STATS`, R.O[3]]);
  for (const m of it.mods || []) lines.push([modLine(m), TIER_COL[m.t]]);
  return lines;
}
export { itemName, RARITIES };
// main stat as icon + number (weapon: damage + swing time, armor: HP); charms/skills as one short line
export function statRow(it, x, y, w) {
  if (it.slot === 'weapon') {
    icon('sword', x + 4, y + 8, { outline: false });
    const d = fmt(weaponD(it));
    text(d, x + 11, y, WHITE, { outline: false });
    const cx = x + 11 + textWidth(d) + 8;
    icon('clock', cx + 4, y + 8, { outline: false });
    text(`${WEAPONS[it.type].cd}S`, cx + 11, y, WHITE, { outline: false });
  } else if (SETS_SLOTS.has(it.slot)) {
    icon('heart', x + 4, y + 8, { outline: false });
    text(fitText('+' + fmt(armorHp(it)), w - 11), x + 11, y, WHITE, { outline: false });
  } else text(fitText(mainStat(it), w), x, y, it.slot === 'charm' ? R.G[3] : WHITE, { outline: false });
}
const SETS_SLOTS = new Set(['helm', 'chest', 'gloves', 'boots']);
