// Biome 4 idle frames: goblin blinks, clanker arms, pot wobble, joker bounce.
import { IDLE, variant, shiftRows } from '../../ui/anim.js';

Object.assign(IDLE, {
  minegoblin: { blink: { chars: 'e', with: 'M' } },
  clanker: { blink: { chars: 'e', with: 'k' }, frames: (rows, t, e) => (Math.floor(t * (e.state === 'windup' ? 12 : 2) + e.uid) % 2 ? variant(rows, 'sway', r => shiftRows(r, 6, 11, 1)) : rows) },
  magicpot: { blink: { chars: 'e', with: 'k' } },
  orc: { blink: { chars: 'e', with: 'M' } },
  joker: { blink: { chars: 'k', with: 'W' }, frames: (rows, t, e) => (Math.floor(t * 5 + e.uid) % 2 ? variant(rows, 'wob', r => shiftRows(r, 0, 4, 1)) : rows) },
  saboteur: { blink: { chars: 'e', with: 'M' } },
  boulder: { blink: { chars: 'e', with: 'S' } },
});
