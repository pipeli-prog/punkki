// Workshop sub-tab: one morphing card per upgrade family (I → II → III → MAX), tutorial-moment gates with
// progress bars, confetti on purchase. Data + logic: src/meta/workshop.js.
import { A, rect, text, icon, region, alpha, panel, button, fitText, textBox, clamp, ease } from '../kit.js';
import { R, INK, WHITE, UI, fmt, costLabel, bar, scrollList } from './ui.js';
import { WORKSHOP, GROUP_NAME, wsState, buyWorkshop, wt } from '../../meta/workshop.js';
import { sparks, floater, flashBox } from './minifx.js';
import { reveal } from './reveal.js';

const ROMAN = ['-', 'I', 'II', 'III', 'IV', 'V'];
const S = { scroll: 0, morph: {} };
export const wsAnyReady = pr => WORKSHOP.some(w => { const s = wsState(pr, w); return s.state === 'ready' && s.afford; });

export function drawWorkshop(y) {
  const { W, L } = A, G = A.game, pr = G.profile;
  const list = [...WORKSHOP].sort((a, b) => order(pr, a) - order(pr, b));
  scrollList(S, list.length, 0, y, W, L.TABS - 2, 40, (i, yy) => card(list[i], yy), null);
}
// ready first, then gated (closest first), then maxed
function order(pr, w) {
  const s = wsState(pr, w);
  return s.state === 'ready' ? (s.afford ? 0 : 1) : s.state === 'locked' ? 2 + (1 - s.prog / w.gate.need) : s.state === 'req' ? 4 : 5;
}

function card(w, y) {
  const { W } = A, G = A.game, pr = G.profile;
  const s = wsState(pr, w), t = s.t, n = w.tiers.length;
  const col = R[w.group][3];
  // tier morph: the card squashes, flashes and flips to the new tier after a purchase
  const m = S.morph[w.id], mk = m ? clamp((A.t - m) / 0.45, 0, 1) : 1;
  const sq = mk < 1 ? Math.abs(Math.cos(mk * Math.PI)) : 1;
  const h = 38, ch = Math.max(2, Math.round(h * sq)), cy = y + Math.round((h - ch) / 2);
  panel(3, cy, W - 6, ch, { fill: s.state === 'max' ? '#2a2a18' : s.state === 'ready' ? UI.panelHi : UI.panel, top: s.state === 'locked' || s.state === 'req' ? UI.panelEdge : col });
  if (ch < h - 2) return;
  if (mk < 1) alpha(1 - mk, () => rect(4, y + 1, W - 8, h - 2, WHITE));
  // icon in a group-coloured socket
  rect(6, y + 4, 18, 18, INK); rect(7, y + 5, 16, 16, s.state === 'locked' || s.state === 'req' ? UI.panel : R[w.group][1]);
  alpha(s.state === 'locked' || s.state === 'req' ? 0.4 : 1, () => icon(w.icon, 15, y + 18, {}));
  text(fitText(w.name.toUpperCase(), W - 36), 28, y + 4, s.state === 'locked' ? R.S[3] : WHITE, { outline: false });
  // tier pips + badge
  for (let k = 0; k < n; k++) rect(28 + k * 6, y + 13, 5, 3, k < t ? col : UI.panelEdge);
  const badge = s.state === 'max' ? 'MAX' : ROMAN[t + 1] || '';
  if (s.state !== 'locked' && s.state !== 'req') text(s.state === 'max' ? 'MAX' : ROMAN[t] || '-', 15, y + 26, s.state === 'max' ? R.G[3] : col, { align: 'center', outline: false });
  const tier = w.tiers[Math.min(t, n - 1)];
  if (s.state === 'max') {
    textBox(tier.desc.toUpperCase(), 28, y + 21, W - 36, 16, R.G[3], { maxLines: 2 });
    return;
  }
  if (s.state === 'locked' || s.state === 'req') {
    const gateTxt = s.state === 'req' ? `NEEDS ${WORKSHOP.find(x => x.id === w.req).name.toUpperCase()} I` : w.gate.text.toUpperCase();
    text(fitText(gateTxt, W - 36), 28, y + 20, R.S[3], { outline: false });
    if (s.state === 'locked') {
      bar(28, y + 29, W - 70, 6, s.prog / w.gate.need, R.T[3]);
      text(`${fmt(s.prog)}/${fmt(w.gate.need)}`, W - 7, y + 28, R.S[3], { align: 'right', outline: false });
    }
    region(3, y, W - 6, h, { onTap: () => { A.sfx('deny'); A.toast({ icon: 'lock', text: gateTxt, pri: 1 }); }, button: true });
    return;
  }
  textBox(w.tiers[t].desc.toUpperCase(), 28, y + 21, W - 80, 16, s.afford ? WHITE : R.S[3], { maxLines: 2 });
  costLabel(s.cost, W - 7, y + 13);
  button(W - 48, y + 24, 42, 12, t ? `TIER ${ROMAN[t + 1]}` : 'BUY', () => {
    if (!buyWorkshop(G, w.id)) { A.sfx('deny'); A.toast({ icon: 'coin', text: 'NOT ENOUGH GOLD OR SHARDS', pri: 1 }); return; }
    S.morph[w.id] = A.t;
    A.sfx('level');
    sparks(W / 2, y + 18, [R.G[3], col, WHITE], 40, 110, 50);
    flashBox(3, y, W - 6, h, WHITE);
    const nt = wt(pr, w.id);
    floater(W / 2, y + 8, nt >= n ? 'MAXED!' : `TIER ${ROMAN[nt]}!`, R.G[3]);
    reveal('card', { title: `${w.name.toUpperCase()} ${nt >= n && n === 1 ? '' : ROMAN[nt]}`.trim(), icon: w.icon, col, confetti: true, lines: [['TIER', ROMAN[nt - 1], ROMAN[nt]]], sub: w.tiers[nt - 1].desc });
  }, { variant: s.afford ? 'gold' : 'dim', disabled: !s.afford });
}
