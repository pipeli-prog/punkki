// Screen + modal registries. A tab screen registers itself from its own file in src/ui/screens/ and is listed
// by one import line in src/ui/screens/index.js. Tab order = `order`.
//   registerScreen(id, { label, icon, order, draw(bg) })   draw: paints the area between HUD strip and tab bar
//   registerModal(id, { draw() })                          open with A.modal = id; close with A.modal = null
export const SCREENS = {};
export const MODALS = {};
export function registerScreen(id, def) { SCREENS[id] = { id, order: 50, ...def }; }
export function registerModal(id, def) { MODALS[id] = { id, ...def }; }
// Fight-tab overlays for custom run phases (e.g. a merchant room sets run.phase = 'merchant'):
//   registerPhaseView('merchant', () => { …draw + regions… })
export const PHASE_VIEWS = {};
export function registerPhaseView(phase, draw) { PHASE_VIEWS[phase] = draw; }
export const tabs = () => Object.values(SCREENS).sort((a, b) => a.order - b.order);
