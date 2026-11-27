// Bone Crypt loop: slow, hollow minor dirge with a tritone sting. Semitones from the root.
import { registerMusic } from '../../audio.js';

registerMusic(3, {
  bpm: 66, root: 82.4, leadType: 'square', bassType: 'sine', vol: 0.8,
  lead: [12, null, null, 15, null, null, 14, null, 12, null, null, 18, null, null, 17, null, 15, null, null, 12, null, null, 11, null, 12, null, null, null, null, null, null, null],
  bass: [0, null, null, null, null, null, null, null, 0, null, null, null, null, null, null, null, -2, null, null, null, null, null, null, null, -5, null, null, null, -7, null, null, null],
});
