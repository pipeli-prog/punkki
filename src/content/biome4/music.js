// Goblin Mines loop: a marching, clanking mixolydian chiptune. Semitones from the root.
import { registerMusic } from '../../audio.js';

registerMusic(4, {
  bpm: 122, root: 110, leadType: 'square', bassType: 'sawtooth', vol: 0.8,
  lead: [12, null, 12, 14, 16, null, 14, null, 12, null, 10, null, 12, null, null, null, 7, null, 7, 9, 10, null, 9, null, 7, null, 5, null, 7, null, null, null],
  bass: [0, null, 0, null, 7, null, 0, null, 0, null, 0, null, 7, null, 5, null, -2, null, -2, null, 5, null, -2, null, -2, null, -2, null, 5, null, 3, null],
  perc: [1, 0, 0, 1, 1, 0, 1, 0],
});
