// Biome 8 idle frames.
import { IDLE, variant, shiftRows } from '../../ui/anim.js';

Object.assign(IDLE, {
  alien: { blink: { chars: 'e', with: 'T' } },
  invader: { frames: (rows, t, e) => (Math.floor(t * 2.5 + e.uid) % 2 ? variant(rows, 'legs', r => [...r.slice(0, 5), r[6], r[5], ...r.slice(7)]) : rows), blink: { chars: 'e', with: 'G' } },
  genie: { blink: { chars: 'e', with: 'B' } },
  curse: { blink: { chars: 'e', with: 'k' } },
  colossus: { blink: { chars: 'y', with: 'S' } },
  core: { frames: (rows, t) => rows },
  sentinel: { blink: { chars: 'w', with: 'B' } },
});
