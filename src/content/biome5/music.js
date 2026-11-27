// Frozen Depths loop: slow, glassy minor arpeggio over a long bass. Semitones from A.
import { registerMusic } from '../../audio.js';

registerMusic(5, {
  bpm: 84, root: 110, leadType: 'triangle', bassType: 'sine', vol: 0.9,
  lead: [12, null, 15, null, 19, null, 15, null, 12, null, 17, null, 20, null, 17, 15, 12, null, 15, null, 19, null, 24, null, 22, null, 19, null, 15, null, null, null],
  bass: [0, null, null, null, null, null, null, null, -4, null, null, null, null, null, null, null, -2, null, null, null, null, null, null, null, -5, null, null, null, null, null, null, null],
});
