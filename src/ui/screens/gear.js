// Gear tab (items, set, skills, journal): implementation in ui/gear.js.
import { registerScreen } from './registry.js';
import { drawGear, gearBadge } from '../gear.js';

registerScreen('gear', { label: 'GEAR', icon: 'shield', order: 20, draw: drawGear, badge: gearBadge });
