// Every tab screen and modal: one import line each (parallel agents add their own line).
// The Fight tab is the battlefield itself (ui/fight.js) and is registered here as order 10.
import { registerScreen } from './registry.js';
import { drawFight } from '../fight.js';
registerScreen('fight', { label: 'FIGHT', icon: 'tabSword', order: 10, draw: () => drawFight(), fight: true });
import './gear.js';
import './forge.js';
import './shop.js';
import './map.js';
import './settings.js';
import './journal.js'; // meta (agent C): achievements, bestiary, compendium, stats
import '../meta/index.js'; // meta (agent C): icons, sfx, skill fx, currency info
