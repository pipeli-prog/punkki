// Infernal Forge loop: driving anvil-like bass pulse and a snarling lead. Semitones from E.
import { registerMusic } from '../../audio.js';

registerMusic(7, {
  bpm: 124, root: 82.4, leadType: 'sawtooth', bassType: 'square', vol: 0.8,
  lead: [12, null, 12, 15, null, 12, 10, null, 12, null, 15, null, 17, 15, 12, null, 12, null, 12, 15, null, 19, 17, null, 15, null, 12, null, 10, null, 12, null],
  bass: [0, null, 0, null, 0, null, 0, 3, 0, null, 0, null, 0, null, -2, null, 0, null, 0, null, 0, null, 0, 3, 5, null, 5, null, 3, null, -2, null],
  perc: [1, 0, 1, 0, 1, 0, 1, 1],
});
