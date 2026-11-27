// Void Rift loop: sparse sci-fi arpeggio over a wobbling bass drone. Semitones from C.
import { registerMusic } from '../../audio.js';

registerMusic(8, {
  bpm: 104, root: 130.8, leadType: 'square', bassType: 'sawtooth', vol: 0.7,
  lead: [12, 19, 24, 19, 12, 19, 22, 19, 10, 17, 22, 17, 10, 17, 20, 17, 8, 15, 20, 15, 8, 15, 19, 15, 7, 14, 19, 14, 7, 14, 17, 14],
  bass: [0, null, null, null, 0, null, null, null, -2, null, null, null, -2, null, null, null, -4, null, null, null, -4, null, null, null, -5, null, null, null, -5, null, -7, null],
});
