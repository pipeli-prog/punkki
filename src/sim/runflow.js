// Run flow (DESIGN §1): room plans, the single door / choice doors, and run modes (biome run, rift, abyss).
// DOM-free. sim/game.js calls into this; content packs add modes with RUNFLOW.modes[id] = { … } (see modes pack).
//
// A plan is an array (index = room - 1) of entries:
//   { type }                     a room behind the single door (fight, mini, boss, …)
//   { type, surprise: true }     a special room behind the single door: the HUD shows "?", the door only hints it
//   { choice: [{ type, ev? }…] } a choice point: the current room shows 2 (3 with Treasure Nose III) doors
// When a door is taken the entry gets `took: { type, ev }` (the HUD shows the type from then on).
// Door / room types: fight elite treasure trap shrine event merchant mini boss + mode types (wave, special).
// Events carry `ev` (EVENTS ids in content/modes/events.js); a random event gets its ev when the room is entered.
import { SCALE } from '../data/balance.js';

export const RUNFLOW = {
  modes: {},            // mode id → hooks, see biome mode below for the full list
  merchantOk: () => false, // set by the modes pack (unlock after the biome 1 boss)
  noseLevel: () => 0,      // Treasure Nose (Workshop) level, set by the modes pack
  hooks: { enter: [], clear: [], step: [], start: [], death: [] }, // extra listeners (modes pack)
};
export const SPECIAL = new Set(['treasure', 'trap', 'shrine', 'event', 'merchant']);

// Trade-off pairs for choice points (never "fight vs loot"); `pre` = allowed right before the boss.
export const PAIRS = [
  { w: 3, doors: [{ type: 'elite' }, { type: 'shrine' }] },
  { w: 3, doors: [{ type: 'event' }, { type: 'treasure' }] },
  { w: 3, doors: [{ type: 'merchant' }, { type: 'shrine' }], merchant: true },
  { w: 2, doors: [{ type: 'elite' }, { type: 'trap' }] },
  { w: 2, doors: [{ type: 'event', ev: 'altar' }, { type: 'event', ev: 'fountain' }] },
];
const THIRD = [{ type: 'treasure' }, { type: 'event' }, { type: 'shrine' }, { type: 'elite' }];

// ---- biome plan: 12 rooms, mini at 6, boss at 12, 2 choice points, a few surprise specials
export function makeBiomePlan(rng, { merchant = false, nose = 0, rooms = 12, mini = 6, miniType = 'mini', bossType = 'boss' } = {}) {
  const plan = Array.from({ length: rooms }, () => ({ type: 'fight' }));
  plan[mini - 1] = { type: miniType };
  plan[rooms - 1] = { type: bossType };
  const order = a => (rng() < 0.5 ? a : [a[1], a[0]]);
  // choice A (room 3 or 4)
  const ca = rng() < 0.5 ? 3 : 4;
  const pa = rng.weighted(PAIRS.filter(p => merchant || !p.merchant), p => p.w);
  plan[ca - 1] = { choice: order(pa.doors.map(d => ({ ...d }))) };
  // choice B (right before the boss): a Shrine-or-Merchant trade-off
  const usedMerchant = !!pa.merchant;
  plan[rooms - 2] = { choice: order(merchant && !usedMerchant ? [{ type: 'shrine' }, { type: 'merchant' }] : [{ type: 'shrine' }, { type: 'event', ev: 'fountain' }]) };
  // surprises: about 1 treasure, 1-2 events, 1 shrine; never two specials in a row
  const isSpecial = i => i >= 0 && i < rooms && (plan[i].choice || (plan[i].surprise && SPECIAL.has(plan[i].type)));
  const free = i => i >= 1 && i < rooms - 2 && plan[i].type === 'fight' && !plan[i].choice && !plan[i].surprise && !isSpecial(i - 1) && !isSpecial(i + 1);
  const specials = ['treasure', 'event', 'shrine'];
  if (rng() < 0.5) specials.push('event');
  for (let i = specials.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [specials[i], specials[j]] = [specials[j], specials[i]]; }
  for (const type of specials) {
    const slots = [];
    for (let i = 1; i < rooms - 2; i++) if (free(i)) slots.push(i);
    if (!slots.length) break;
    plan[slots[Math.floor(rng() * slots.length)]] = { type, surprise: true };
  }
  // elites on their own sometimes (from room 3)
  const nElite = 1 + (rng() < 0.4 ? 1 : 0);
  for (let k = 0; k < nElite; k++) {
    const slots = [];
    for (let i = 2; i < rooms - 2; i++) if (plan[i].type === 'fight' && !plan[i].choice && !plan[i].surprise && i !== mini - 2) slots.push(i);
    if (slots.length) plan[slots[Math.floor(rng() * slots.length)]] = { type: 'elite', surprise: true };
  }
  if (nose >= 3) for (const e of plan) if (e.choice) {
    const extra = THIRD.filter(t => !e.choice.some(c => c.type === t.type));
    if (extra.length) e.choice.push({ ...extra[Math.floor(rng() * extra.length)] });
  }
  return plan;
}

// Structural check (used by tools/test.mjs and the modes pack in dev).
export function checkPlan(plan, { rooms = 12, mini = 6, miniType = 'mini', bossType = 'boss' } = {}) {
  const err = [];
  if (plan.length !== rooms) err.push(`length ${plan.length}`);
  if (plan[0].type !== 'fight' || plan[0].choice) err.push('room 1 must be a fight');
  if (plan[mini - 1]?.type !== miniType) err.push(`room ${mini} must be ${miniType}`);
  if (plan[rooms - 1]?.type !== bossType) err.push(`room ${rooms} must be ${bossType}`);
  const choices = plan.map((e, i) => (e.choice ? i + 1 : 0)).filter(Boolean);
  if (choices.length !== 2 || ![3, 4].includes(choices[0]) || choices[1] !== rooms - 1) err.push(`choice rooms ${choices}`);
  const spec = plan.map(e => !!(e.choice || (e.surprise && SPECIAL.has(e.type))));
  for (let i = 1; i < rooms; i++) if (spec[i] && spec[i - 1]) err.push(`specials in a row at ${i}/${i + 1}`);
  const merch = plan.reduce((n, e) => n + (e.type === 'merchant' ? 1 : 0) + (e.choice || []).filter(c => c.type === 'merchant').length, 0);
  if (merch > 1) err.push('merchant more than once');
  for (const e of plan) if (e.choice && (e.choice.length < 2 || e.choice.every(c => c.type === 'fight'))) err.push('bad choice');
  for (const e of plan) if (e.choice && e.choice.some(c => c.type === 'fight')) err.push('fight offered as a choice');
  return err;
}

export const modeOf = G => RUNFLOW.modes[G.run?.mode || 'biome'] || RUNFLOW.modes.biome;
export const planEntry = (run, room) => run?.plan?.[room - 1] || null;

// The doors the room `room` leads to (what the back wall shows): [{ type, ev?, surprise? }] or [] at the end.
export function doorsAfter(run, room = run.room) {
  const e = planEntry(run, room + 1);
  if (!e) return [];
  if (e.choice) return e.choice.map((c, i) => ({ ...c, i }));
  return [{ type: e.type, ev: e.ev, surprise: !!e.surprise, i: 0 }];
}

// Default (biome) mode. Every hook is optional on other modes; missing ones fall back to these.
RUNFLOW.modes.biome = {
  plan: (G, run) => makeBiomePlan(G.rng, { merchant: RUNFLOW.merchantOk(G), nose: RUNFLOW.noseLevel(G) }),
  d: G => SCALE.roomIndex(G.run?.biome || 1, G.run?.room || 1),
  label: (G, room) => `${G.run?.biome || 1}-${room}`,
  rooms: G => G.run?.plan?.length || 12,
};
