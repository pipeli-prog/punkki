// Mossy Cellar loop: a plucky minor march over a walking bass, light drips of percussion. Semitones from the root.
import { registerMusic } from '../../audio.js';

registerMusic(1, {
  bpm: 108, root: 110, leadType: 'square', bassType: 'triangle', vol: 0.8,
  lead: [12, null, 15, null, 17, null, 15, 12, null, null, 10, null, 12, null, null, null, 12, null, 15, null, 19, null, 17, 15, null, 17, null, 15, 12, null, null, null],
  bass: [0, null, 0, null, 7, null, 7, null, 3, null, 3, null, 5, null, 7, null, 0, null, 0, null, 8, null, 8, null, 7, null, 5, null, 3, null, 2, null],
  perc: [1, 0, 0, 0, 1, 0, 1, 0],
});
