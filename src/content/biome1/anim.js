// Biome 1 idle frames: blinks, wing flaps, wisp flicker, ant legs (see ui/anim.js for the format).
import { IDLE, variant, flapRows, shiftRows } from '../../ui/anim.js';

Object.assign(IDLE, {
  rat: { blink: { chars: 'e', with: 'F' } },
  ratking: { blink: { chars: 'e', with: 'F' } },
  goblin: { blink: { chars: 'e', with: 'M' } },
  gravedigger: { blink: { chars: 'e', with: 'k' } },
  slime: { blink: { chars: 'wk', with: 'T', rows: [6, 7] } },
  slimelet: { blink: { chars: 'k', with: 'T', rows: [4] } },
  wisp: {
    blink: { chars: 'k', with: 'B' },
    frames: (rows, t, e) => (Math.floor(t * 8 + e.uid) % 2 ? variant(rows, 'flick', r => ['.....B...', '....BB...', '..B.BBB..', ...r.slice(3)]) : rows),
  },
  bat: {
    blink: { chars: 'e', with: 'V' },
    frames: (rows, t, e) => {
      const f = [-1, 0, 1, 0][Math.floor(t * (e.state === 'windup' ? 16 : 9) + e.uid) % 4];
      return { rows: variant(rows, 'flap' + f, r => flapRows(r, 8, 17, f)), pad: 3 };
    },
  },
  ant: {
    blink: { chars: 'y', with: 'R' },
    frames: (rows, t, e) => (Math.floor(t * 7 + e.uid) % 2 ? variant(rows, 'legs', r => shiftRows(r, 6, 8, 1)) : rows),
  },
});
