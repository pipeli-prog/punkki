// Boons (DESIGN §8). stats: added to the shared additive pools per stack. flags: special behaviour in sim/combat.js.
export const BOON_RARITY = [
  { id: 'common', weight: 100, max: 3 },
  { id: 'uncommon', weight: 55, max: 3 },
  { id: 'rare', weight: 26, max: 2 },
  { id: 'epic', weight: 10, max: 1 },
  { id: 'legendary', weight: 3, max: 1 },
];

const B = (id, name, r, icon, desc, stats = {}, extra = {}) => ({ id, name, r, icon, desc, stats, ...extra });

export const BOONS = [
  // common
  B('whetstone', 'Whetstone', 0, 'sword', '+15% damage', { dmgPct: 0.15 }),
  B('ironskin', 'Iron Skin', 0, 'heart', '+12% max HP', { hpPct: 0.12 }),
  B('quickhands', 'Quick Hands', 0, 'clock', '-8% weapon cooldown', { wcd: 0.08 }),
  B('coinpurse', 'Coin Purse', 0, 'coin', '+25% gold', { goldPct: 0.25 }),
  B('scholar', "Scholar's Eye", 0, 'book', '+25% XP', { xpPct: 0.25 }),
  B('keenedge', 'Keen Edge', 0, 'star', '+5% crit chance', { crit: 0.05 }),
  B('thickhide', 'Thick Hide', 0, 'shield', '+6% damage reduction', { dr: 0.06 }),
  B('adrenal', 'Adrenal Rush', 0, 'boot', '+20% attack speed 3 s after a kill', { adrenal: 0.2 }),
  // uncommon
  B('bloodlust', 'Bloodlust', 1, 'drop', 'Heal 2% max HP per kill', { killHeal: 0.02 }),
  B('momentum', 'Momentum', 1, 'arrow', '+2% dmg per hit (max 40%), resets when hit', { momentum: 0.02 }),
  B('glassdagger', 'Glass Dagger', 1, 'sword', '+30% damage, +15% damage taken', { dmgPct: 0.3, taken: 0.15 }),
  B('overclock', 'Overclock', 1, 'clock', '-15% skill cooldowns', { scd: 0.15 }),
  B('execnod', "Executioner's Nod", 1, 'skull', '+30% vs foes below 40% HP', { vsLow40: 0.3 }),
  B('trance', 'Battle Trance', 1, 'flame', 'Frenzy builds 50% faster', { frenzyRate: 0.5 }),
  B('secondwind', 'Second Wind', 1, 'wing', 'Revive once at 30% HP', {}, { flag: 'secondwind', max: 1 }),
  // rare
  B('chain', 'Chain Lightning', 2, 'bolt', '20% chance: arc 40% dmg to another foe', { chain: 0.2 }),
  B('vampaura', 'Vampiric Aura', 2, 'drop', 'Heal 3% of damage dealt', { lifesteal: 0.03 }),
  B('echo', 'Echoing Strikes', 2, 'arrow', '20% chance to strike twice', { echo: 0.2 }),
  B('reinforced', 'Reinforced Core', 2, 'shield', '+1 shield charge', { charges: 1 }),
  B('cdrift', 'Cooldown Rift', 2, 'clock', 'Skills reset every room', {}, { flag: 'cdrift', max: 1 }),
  B('spikedward', 'Spiked Ward', 2, 'shield', 'Blocks reflect 40% damage', { spikedBlock: 0.4 }),
  B('berserk', "Berserker's Pact", 2, 'skull', '+1% dmg per 1% HP missing', {}, { flag: 'berserk', max: 1 }),
  B('timedil', 'Time Dilation', 2, 'clock', 'Enemies act 12% slower', { slow: 0.12 }),
  // epic
  B('inferno', 'Inferno', 3, 'flame', 'All hits burn', {}, { flag: 'inferno' }),
  B('frostbind', 'Frostbind', 3, 'snow', 'Hits freeze for 0.5 s', {}, { flag: 'frostbind' }),
  B('twinsouls', 'Twin Souls', 3, 'sword', 'Weapon hits twice at 60%', {}, { flag: 'twinsouls' }),
  B('reaper', "Reaper's Mark", 3, 'skull', 'Execute normal foes below 15%', {}, { flag: 'reaper' }),
  B('guardian', 'Guardian Angel', 3, 'wing', 'Survive a lethal hit (60 s cooldown)', {}, { flag: 'guardian' }),
  B('golden', 'Golden Touch', 3, 'coin', 'Kills drop x2 gold', { goldMult: 1 }),
  // legendary
  B('soulharvest', 'Soul Harvest', 4, 'skull', '+1% dmg per kill this run (max 100%)', {}, { flag: 'soulharvest' }),
  B('avatar', 'Avatar of War', 4, 'star', 'Every 10th hit crits x4', {}, { flag: 'avatar' }),
  B('timelord', 'Time Lord', 4, 'clock', '-30% all cooldowns', { allCd: 0.3 }),
  B('immortal', 'Immortal Rage', 4, 'flame', '3 s invulnerable below 20% HP, once per room', {}, { flag: 'immortal' }),
  B('hoard', "Dragon's Hoard", 4, 'coin', 'x2 gold and XP', { goldMult: 1, xpMult: 1 }),
  // synergies (offered only when you own both parents)
  B('plasma', 'Plasma Storm', 3, 'bolt', 'Chain Lightning arcs twice and burns', {}, { flag: 'plasma', needs: ['inferno', 'chain'] }),
  B('glacial', 'Glacial Age', 3, 'snow', 'Frozen foes take +40% damage', {}, { flag: 'glacial', needs: ['frostbind', 'timedil'] }),
  B('mirror', 'Mirror Dance', 4, 'arrow', 'Echoes can echo again', {}, { flag: 'mirror', needs: ['twinsouls', 'echo'] }),
];
export const BOON_BY_ID = Object.fromEntries(BOONS.map(b => [b.id, b]));
