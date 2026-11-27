// Settings modal. Actions (save export/import/reset…) are provided by main.js as A.settingsActions.
import { RAMPS, INK, WHITE, UI } from '../../gfx/palette.js';
import { compile } from '../../gfx/sprite.js';
import { ICON } from '../../art/sprites.js';
import { A, rect, text, icon, region, alpha, panel, button, wrap, fitText, textBox } from '../kit.js';
import { registerModal } from './registry.js';

const R = RAMPS;

// ---------- settings ----------
function drawSettings(actions) {
  const { W, L, ctx } = A;
  const s = A.settings;
  const k = Math.min(1, (A.t - (A.modalT || 0)) / 0.18), e = 1 - (1 - k) ** 3;
  alpha(0.75 * e, () => rect(0, 0, W, A.H, INK));
  region(0, 0, W, A.H, { onTap: () => {}, block: false });
  // panel just fits its rows (sound, shake, export/import, reset, [retreat], close, version)
  const h = 22 + 36 + 4 + 18 + 18 + (A.game.canRetreat() ? 18 : 0) + 6 + 28;
  const x = 6, w = W - 12, y = Math.round(L.FIELD + (L.PANEL - L.FIELD - h) / 2 + (1 - e) * 24);
  panel(x, y, w, h, { fill: UI.panel, top: R.G[2] });
  region(x, y, w, h, { onTap: () => {} });
  text('SETTINGS', W / 2, y + 6, R.G[3], { align: 'center' });
  rect(x + 6, y + 16, w - 12, 1, UI.panelEdge);
  let yy = y + 22;
  const row = (label, value, onTap, variant = 'blue') => {
    text(label, x + 6, yy + 4, WHITE, { outline: false });
    button(x + w - 46, yy, 40, 14, value, onTap, { variant });
    yy += 18;
  };
  row('SOUND', s.sound ? 'ON' : 'OFF', () => actions.set('sound', !s.sound), s.sound ? 'green' : 'dim');
  row('SHAKE', s.shake ? 'ON' : 'OFF', () => actions.set('shake', !s.shake), s.shake ? 'green' : 'dim');
  yy += 4;
  const bw = Math.floor((w - 16) / 2);
  button(x + 6, yy, bw, 14, 'EXPORT', actions.exportSave, { variant: 'blue' });
  button(x + 10 + bw, yy, bw, 14, 'IMPORT', actions.importSave, { variant: 'blue' });
  yy += 18;
  const armed = A.resetArmed && A.t - A.resetArmed < 3;
  button(x + 6, yy, w - 12, 14, armed ? 'TAP AGAIN' : 'RESET SAVE', actions.reset, { variant: 'red' });
  yy += 18;
  if (A.game.canRetreat()) {
    const armedR = A.retreatArmed && A.t - A.retreatArmed < 3;
    button(x + 6, yy, w - 12, 14, armedR ? 'TAP AGAIN' : 'RETREAT', () => {
      if (!armedR) { A.retreatArmed = A.t; return; }
      A.retreatArmed = 0; A.modal = null; A.tab = 'fight'; A.game.retreat();
    }, { variant: armedR ? 'red' : 'dim' });
    yy += 18;
  }
  // (lifetime records live in the Journal: Gear > book > STATS)
  button(x + 6, y + h - 28, w - 12, 15, 'CLOSE', actions.close, { variant: 'gold' });
  text(fitText('V' + A.version, w - 12), W / 2, y + h - 10, R.S[2], { align: 'center', outline: false });
}
registerModal('settings', { draw: () => drawSettings(A.settingsActions) });
