// Set icons for the Abyss sets: Phoenix Plumage (11) and Singularity Frame (12).
import { ICON, SET_ICON } from '../../art/sprites.js';

Object.assign(ICON, {
  phxcrest: ['O...O.O...O', 'OO.OOGOO.OO', 'OOOOOOOOOOO', 'OROOOGOOORO', 'OOOkOOOkOOO', '.OOOOOOOOO.', '..G.OOO.G..'],
  phxrobe: ['OO..OOO..OO', 'OOOOOGOOOOO', 'ORROOGOORRO', 'ORRROGORRRO', '.ORRRGRRRO.', '.OORRGRROO.', '..OOOGOOO..', '..GOOOOOG..'],
  phxtalon: ['G.G.G.....', 'G.G.G.....', 'OOOOOOO...', 'OROROROO..', 'OOOOOOOOO.', 'GOOOOOOO..', '.RRRRRR...'],
  phxboots: ['..OOOO....', '..OOOO....', '..OOOO....', '.OOOOOO...', 'OOOOOOOOO.', 'OOOOOOOOOO', 'GGGGGGGGG.'],
  singvisor: ['..W...W..', '.WWWWWWW.', 'WWWWWWWWW', 'WWkkkkkWW', 'WWkwwwkWW', 'WWWWWWWWW', 'WW.WWW.WW'],
  singframe: ['WWW...WWW', 'WWWWWWWWW', 'WWkkWkkWW', 'WWkwwwkWW', '.WWkkkWW.', '.WWWWWWW.', '.WWWVWWW.', '..WWWWW..'],
  singgrips: ['W.W.W.....', 'W.W.W.....', 'WWWWWWW...', 'WkWkWkWW..', 'WWWWWWWWW.', 'VWWWWWWW..', '.VVVVVV...'],
  singboots: ['..WWWW....', '..WWWW....', '..WWWW....', '.WWWWWW...', 'WWWWWWWWW.', 'WWWWWWWWWW', 'VVVVVVVVV.'],
});
SET_ICON.phoenix = { helm: 'phxcrest', chest: 'phxrobe', gloves: 'phxtalon', boots: 'phxboots' };
SET_ICON.singularity = { helm: 'singvisor', chest: 'singframe', gloves: 'singgrips', boots: 'singboots' };
