// Sunken Temple loop: slow rolling bass, bubbly pentatonic bell notes. Semitones from D.
import { registerMusic } from '../../audio.js';

registerMusic(6, {
  bpm: 96, root: 146.8, leadType: 'sine', bassType: 'triangle', vol: 1,
  lead: [12, null, 19, null, 16, 14, null, 12, null, 21, null, 19, 16, null, 14, null, 12, null, 19, null, 24, 21, null, 19, null, 16, null, 14, 12, null, null, null],
  bass: [0, null, null, 0, null, null, 7, null, 5, null, null, 5, null, null, 3, null, 0, null, null, 0, null, null, 7, null, 5, null, null, 3, null, null, 7, null],
  perc: [1, 0, 0, 0],
});
