// Biome 2 idle frames: blinks, spider legs, bee wing buzz, spore-puff bob, druid sway.
import { IDLE, variant, flapRows, shiftRows } from '../../ui/anim.js';

Object.assign(IDLE, {
  spider: { blink: { chars: 'e', with: 'V' }, frames: (rows, t, e) => (Math.floor(t * (e.state === 'windup' ? 12 : 5) + e.uid) % 2 ? variant(rows, 'legs', r => shiftRows(r, 4, 6, 1)) : rows) },
  spiderling: { blink: { chars: 'e', with: 'V' }, frames: (rows, t, e) => (Math.floor(t * 9 + e.uid) % 2 ? variant(rows, 'legs', r => shiftRows(r, 3, 4, 1)) : rows) },
  sporepuff: { blink: { chars: 'k', with: 'W' } },
  mimic: { blink: { chars: 'k', with: 'R' } },
  druid: { blink: { chars: 'ke', with: 'F' } },
  bee: { frames: (rows, t, e) => { const f = [-1, 1][Math.floor(t * 22 + e.uid) % 2]; return { rows: variant(rows, 'buzz' + f, r => flapRows(r, 7, 17, f, 3)), pad: 3 }; } },
  sporeshroom: { blink: { chars: 'ke', with: 'T' } },
  broodmother: { blink: { chars: 'e', with: 'V' }, frames: (rows, t, e) => (Math.floor(t * 3 + e.uid) % 2 ? variant(rows, 'legs', r => shiftRows(r, 1, 6, 1)) : rows) },
});
