// Biome 6 idle frames: jellyfish pulse, mermaid sway, shark tail, scorpion tail.
import { IDLE, variant, shiftRows } from '../../ui/anim.js';

Object.assign(IDLE, {
  mermaid: { blink: { chars: 'k', with: 'P' } },
  shark: { blink: { chars: 'e', with: 'B' }, frames: (rows, t, e) => (Math.floor(t * 3 + e.uid) % 2 ? variant(rows, 'tail', r => shiftRows(r, 11, 13, 1)) : rows) },
  jellyfish: { frames: (rows, t, e) => (Math.floor(t * 2.2 + e.uid) % 2 ? variant(rows, 'pulse', r => [...r.slice(0, 7), ...shiftRows(r.slice(7), 0, 9, 1)]) : rows) },
  scorpion: { blink: { chars: 'e', with: 'R' }, frames: (rows, t, e) => (Math.floor(t * (e.state === 'windup' ? 14 : 3) + e.uid) % 2 ? variant(rows, 'sting', r => shiftRows(r, 0, 3, 1)) : rows) },
  gargoyle: { blink: { chars: 'e', with: 'S' } },
  possessedknight: { blink: { chars: 'e', with: 'S' } },
  knightbare: { blink: { chars: 'e', with: 'k' } },
  hydra: { blink: { chars: 'e', with: 'T' } },
  hydrahead: { blink: { chars: 'e', with: 'T' } },
});
