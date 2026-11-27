// Small registries for parallel content work (see ARCHITECTURE.md). Every function here only adds entries,
// so separate content packs never need to edit the same file.
import { RUN } from './balance.js';
import { BOONS, BOON_BY_ID } from './boons.js';
import { SKILLS } from './skills.js';
import { WEAPONS, CHARMS, MODS } from './items.js';

// ---- save schema: extra top-level profile fields + versioned migrations
export const PROFILE_FIELDS = {};                 // key -> () => default value (fresh copy)
export const MIGRATIONS = [];                     // { v, fn(profile) } run in order for saves older than v
export function registerProfileField(key, makeDefault) { PROFILE_FIELDS[key] = makeDefault; }
export function registerMigration(v, fn) { MIGRATIONS.push({ v, fn }); MIGRATIONS.sort((a, b) => a.v - b.v); }
export const saveVersion = () => Math.max(1, ...MIGRATIONS.map(m => m.v));

// ---- rooms and doors
// ROOM_TYPES[type] = { compose(G, ctx) -> waves[][], onIntroEnd?(G), noTime? }  ctx = { room, rng, wave(n), biome }
export const ROOM_TYPES = {};
export function registerRoomType(type, def) { ROOM_TYPES[type] = def; }
export function registerDoor(type, weight, { minRoom = 0, maxPerBiome = 0 } = {}) { RUN.doors.push({ type, weight, minRoom, maxPerBiome }); }

// ---- items, boons, skills
export function registerBoon(b) { BOONS.push(b); BOON_BY_ID[b.id] = b; }
export function registerSkill(id, def) { SKILLS[id] = def; }
export function registerWeapon(id, def) { WEAPONS[id] = def; }
export function registerCharm(id, def) { CHARMS[id] = def; }
export function registerMod(id, def) { MODS[id] = def; }

// ---- sim hooks (meta systems: forge, workshop, achievements, candies…; see src/meta/)
// onSim(fn(G, ev)): runs synchronously for every G.emit (keep it cheap; switch on ev.type).
// registerStatHook(fn(s, profile, eq), 'pre'|'post'): 'pre' runs before D/HP/CD are derived (feed pools,
// s.baseDmg / s.baseHp / s.baseDmgPct), 'post' after (read-only extras such as the off-hand).
// HOOKS: optional single-owner combat hooks, each called guarded (HOOKS.x?.(…)) from sim/combat.js.
export const SIM_LISTENERS = [];
export function onSim(fn) { SIM_LISTENERS.push(fn); }
export const STAT_HOOKS = { pre: [], post: [] };
export function registerStatHook(fn, when = 'pre') { STAT_HOOKS[when].push(fn); }
export const HOOKS = {};

// ---- rift / abyss bosses: registerRiftBoss(enemyId, { tier: 1-4 (1 = common rift … 4 = mythic), abyss: true|false, from: first Abyss/rift boss index })
// Enemy defs themselves are registered with registerEnemies (data/enemies.js). Rift rooms read RIFT_BOSSES to pick a boss.
export const RIFT_BOSSES = {};
export function registerRiftBoss(id, def = {}) { RIFT_BOSSES[id] = { id, tier: 1, abyss: true, ...def }; }
