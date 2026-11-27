// Biome 3 idle frames: blinks, skeleton sway, bat-like crow flap, banshee float, vampire cape.
import { IDLE, variant, flapRows, shiftRows } from '../../ui/anim.js';

Object.assign(IDLE, {
  skeleton: { blink: { chars: 'e', with: 'k' }, frames: (rows, t, e) => (Math.floor(t * (e.state === 'windup' ? 14 : 2.2) + e.uid) % 2 ? variant(rows, 'sway', r => shiftRows(r, 8, 15, 1)) : rows) },
  zombie: { blink: { chars: 'e', with: 'M' }, frames: (rows, t, e) => (Math.floor(t * 1.6 + e.uid) % 2 ? variant(rows, 'sway', r => shiftRows(r, 0, 5, 1)) : rows) },
  crow: { blink: { chars: 'y', with: 'S' }, frames: (rows, t, e) => { const f = [-1, 0, 1, 0][Math.floor(t * (e.state === 'windup' ? 15 : 8) + e.uid) % 4]; return { rows: variant(rows, 'flap' + f, r => flapRows(r, 4, 6, f, 3)), pad: 3 }; } },
  vampire: { blink: { chars: 'e', with: 'k' } },
  banshee: { blink: { chars: 'w', with: 'B' }, frames: (rows, t, e) => (Math.floor(t * 3 + e.uid) % 2 ? variant(rows, 'waft', r => shiftRows(r, 10, 14, 1)) : rows) },
  skeletongang: { blink: { chars: 'e', with: 'k' } },
  lich: { blink: { chars: 'e', with: 'k' } },
});
