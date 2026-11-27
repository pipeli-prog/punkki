// Abyss loop: a low detuned drone, tritone stabs. Registered for biome id 9 and 'abyss'.
import { registerMusic } from '../../audio.js';

const abyss = {
  bpm: 76, root: 65.4, leadType: 'sawtooth', bassType: 'sine', vol: 0.8,
  lead: [null, null, 18, null, null, null, 12, null, null, null, 17, null, null, 19, null, null, null, null, 18, null, null, null, 11, null, null, 15, null, null, 12, null, null, null],
  bass: [0, null, null, null, null, null, null, null, 1, null, null, null, null, null, null, null, 0, null, null, null, null, null, null, null, -1, null, null, null, 6, null, null, null],
};
registerMusic(9, abyss); registerMusic('abyss', abyss);
