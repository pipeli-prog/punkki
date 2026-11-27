// Set icons for the Rift sets: Riftwalker's Garb (teal) and Chrono Mantle (blue, brass).
import { ICON, SET_ICON } from '../../art/sprites.js';

Object.assign(ICON, {
  rwhood: ['...TTT...', '..TTTTT..', '.TTkkkTT.', 'TTkwkwkTT', 'TTkkkkkTT', 'TTTTTTTTT', 'T.T.T.T.T'],
  rwcloak: ['TT..T..TT', 'TTTTTTTTT', 'TTVTTTVTT', 'TTTVTVTTT', '.TTTVTTT.', '.TTTTTTT.', '..TTTTT..', '.T.T.T.T.'],
  rwgrips: ['V.V.V.....', 'T.T.T.....', 'TTTTTTT...', 'TkTkTkTT..', 'TTTTTTTTT.', 'VTTTTTTT..', '.TTTTTT...'],
  rwboots: ['..TTTT....', '..TTTT....', '..TVTT....', '.TTTTTT...', 'TTTTTTTTT.', 'TTTTTTTTTT', 'VVVVVVVVV.'],
  chcrown: ['G..G..G..', 'G.GGG.G..', 'GGGGGGG..', 'GBBBBBG..', 'GBwBwBG..', 'GGGGGGG..'],
  chplate: ['BB.....BB', 'BBBBBBBBB', 'BBGGGGGBB', 'BBBGwGBBB', '.BBBGBBB.', '.BBGwGBB.', '..BGGGB..', '..BBBBB..'],
  chgaunt: ['G.G.G.....', 'B.B.B.....', 'BBBBBBB...', 'BGBGBGBB..', 'BBBBBBBBB.', 'GBBBBBBB..', '.BBBBBB...'],
  chboots: ['..BBBB....', '..BBBB....', '..BGBB....', '.BBBBBB...', 'BBBBBBBBB.', 'BBBBBBBBBB', 'GGGGGGGGG.'],
});
SET_ICON.riftwalker = { helm: 'rwhood', chest: 'rwcloak', gloves: 'rwgrips', boots: 'rwboots' };
SET_ICON.chrono = { helm: 'chcrown', chest: 'chplate', gloves: 'chgaunt', boots: 'chboots' };
