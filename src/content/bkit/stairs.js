// Door-transition flavour: each B biome restyles the stairwell (wall ramp, light tint, lamp sprite, glow).
import { RAMPS } from '../../gfx/palette.js';
import { STAIR_STYLE } from '../../ui/doors.js';

const R = RAMPS;
const lamp = c => ['..' + c + '..', '.' + c + c + c + '.', '.' + c + 'w' + c + '.', '..' + c + '..', '.' + c.toUpperCase() + c.toUpperCase() + c.toUpperCase() + '.', '..' + c.toLowerCase() + '..', '..' + c.toLowerCase() + '..', '..' + c.toLowerCase() + '..'];
Object.assign(STAIR_STYLE, {
  frozen: { wall: 'B', light: 'B', torch: ['..T..', '.TTT.', '.TwT.', '..T..', '.BBB.', '..b..', '..b..', '..b..'], glow: [R.B[2], R.T[3]] },
  sunken: { wall: 'T', light: 'T', torch: ['..B..', '.BBB.', '.BwB.', '..B..', '.TTT.', '..t..', '..t..', '..t..'], glow: [R.T[2], R.B[3]] },
  forge: { wall: 'R', light: 'O', glow: [R.O[2], R.G[3]] },
  rift: { wall: 'V', light: 'V', torch: ['..V..', '.VVV.', '.VwV.', '..V..', '.SSS.', '..s..', '..s..', '..s..'], glow: [R.V[2], R.B[3]] },
  abyss: { wall: 'V', light: 'V', torch: ['..R..', '.RRR.', '.RwR.', '..R..', '.SSS.', '..s..', '..s..', '..s..'], glow: [R.R[2], R.V[3]] },
});
void lamp;
