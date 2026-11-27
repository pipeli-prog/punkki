// Fungal Grotto loop: dreamy, bubbling pentatonic over a slow drone. Semitones from the root.
import { registerMusic } from '../../audio.js';

registerMusic(2, {
  bpm: 96, root: 98, leadType: 'sine', bassType: 'triangle', vol: 0.95,
  lead: [12, null, 16, 19, null, 16, null, 14, 12, null, 14, 17, null, 14, null, null, 12, null, 16, 19, null, 24, null, 21, 19, null, 16, null, 14, null, 12, null],
  bass: [0, null, null, null, null, null, null, null, -3, null, null, null, null, null, null, null, -5, null, null, null, null, null, null, null, -7, null, null, null, -5, null, null, null],
  perc: [0, 0, 1, 0, 0, 0, 1, 0],
});
