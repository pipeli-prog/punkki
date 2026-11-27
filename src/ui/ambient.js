// Ambient life per biome: drifting dust, drips, falling pebbles, subtle light flicker.
// Registry: AMBIENT[name] = (ctx, dt, t, W, L, state) — a biome picks one with `ambient: 'name'` (default 'cellar').
import { BIOMES } from '../data/biomes.js';
import { A } from './kit.js';

export const AMBIENT = {};

const state = {};
let lastT = 0;
export function drawAmbient(ctx, biome = 1) {
  const { W, L } = A;
  const dt = Math.min(0.1, Math.max(0, A.t - lastT)); lastT = A.t;
  const name = BIOMES[biome]?.ambient || 'cellar';
  (AMBIENT[name] || (() => {}))(ctx, dt, A.t, W, L, state[name] ||= {});
}
