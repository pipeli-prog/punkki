// Biome 7 idle frames.
import { IDLE, variant, shiftRows } from '../../ui/anim.js';

Object.assign(IDLE, {
  demon: { blink: { chars: 'e', with: 'R' } },
  golem: { blink: { chars: 'O', with: 's' } },
  masks: { blink: { chars: 'y', with: 'k' } },
  matryoshka: { blink: { chars: 'k', with: 'P' } },
  matryoshka2: { blink: { chars: 'k', with: 'P' } },
  matryoshka3: { blink: { chars: 'k', with: 'P' } },
  bear: { blink: { chars: 'e', with: 'F' }, frames: (rows, t, e) => (Math.floor(t * 9 + e.uid) % 2 ? variant(rows, 'hop', r => shiftRows(r, 7, 9, 1)) : rows) },
  dragon: { blink: { chars: 'e', with: 'R' }, frames: (rows, t, e) => (e.state === 'windup' && Math.floor(t * 14) % 2 ? variant(rows, 'breath', r => shiftRows(r, 0, 6, 1)) : rows) },
  warlord: { blink: { chars: 'e', with: 'R' } },
});
