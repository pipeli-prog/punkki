// Biome 5 idle frames.
import { IDLE, variant, flapRows } from '../../ui/anim.js';

Object.assign(IDLE, {
  yeti: { blink: { chars: 'y', with: 'B' } },
  assassin: { blink: { chars: 'e', with: 'S' } },
  giantbat: {
    blink: { chars: 'e', with: 'V' },
    frames: (rows, t, e) => { const f = [-1, 0, 1, 0][Math.floor(t * (e.state === 'windup' ? 12 : 5) + e.uid) % 4]; return { rows: variant(rows, 'gflap' + f, r => flapRows(r, 6, 14, f, 3)), pad: 3 }; },
  },
  batling: { frames: (rows, t, e) => { const f = [-1, 1][Math.floor(t * 12 + e.uid) % 2]; return { rows: variant(rows, 'bl' + f, r => flapRows(r, 2, 4, f, 2)), pad: 2 }; } },
  thundercloud: { frames: (rows, t, e) => rows },
  frostwraith: { blink: { chars: 'e', with: 'B' } },
});
