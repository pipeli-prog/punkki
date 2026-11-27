// Minigames entry point (see core.js for the API):
//   startMinigame(id, { tier, practice, onDone(result), stake, title })   ids: lockpick, conduit, cups, rocks
export { startMinigame, minigameOpen, registerMinigame, MG } from './core.js';
import './lockpick.js';
import './conduit.js';
import './cups.js';
import './rocks.js';
