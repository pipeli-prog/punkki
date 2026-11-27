// Tiny WebAudio synth for SFX (DESIGN §15.4). Starts on the first tap (iOS rule).
let ac = null, master = null, enabled = true;
const last = {};

// iOS: Web Audio is silenced by the ring/silent switch unless the page asks for a 'playback' session
// (iOS 17+). The context may only start inside a user gesture, so main.js calls this from pointerdown,
// touchend and click; a 1-sample silent buffer "unlocks" the output on older iOS versions.
function playbackSession() {
  try { if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; } catch { /* ignore */ }
}
export function initAudio() {
  playbackSession();
  if (ac) { if (ac.state !== 'running') ac.resume().catch(() => {}); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ac = new AC();
  master = ac.createGain(); master.gain.value = 0.35; master.connect(ac.destination);
  try {
    const b = ac.createBuffer(1, 1, 22050), s = ac.createBufferSource();
    s.buffer = b; s.connect(ac.destination); s.start(0);
  } catch { /* ignore */ }
  if (ac.state !== 'running') ac.resume().catch(() => {});
}
export function setSound(on) { enabled = on; }
// app hidden (home screen / lock): silence everything; resumes on return (initAudio also resumes on the next tap)
export function pauseAudio(hidden) { try { if (!ac) return; if (hidden) ac.suspend(); else ac.resume(); } catch { /* ignore */ } }

function tone(f0, f1, dur, type = 'square', vol = 0.3, delay = 0) {
  const t = ac.currentTime + delay;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}
let noiseBuf = null;
function noise(dur, vol = 0.3, hp = 800, delay = 0) {
  if (!noiseBuf) { noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const t = ac.currentTime + delay;
  const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter();
  s.buffer = noiseBuf; f.type = 'highpass'; f.frequency.value = hp;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.02);
}
const arp = (notes, step, type = 'square', vol = 0.18, dur = 0.12) => notes.forEach((n, i) => tone(n, n, dur, type, vol, i * step));

// SFX registry: registerSfx(name, () => { tone(...); noise(...); }) from any module; play with A.sfx(name).
export function registerSfx(name, fn) { SFX[name] = fn; }
export { tone, noise, arp };
const SFX = {
  hit: () => { noise(0.06, 0.25, 1500); tone(220, 90, 0.08, 'square', 0.15); },
  jab: () => tone(520 + Math.random() * 80, 300, 0.04, 'square', 0.06),
  crit: () => { noise(0.1, 0.3, 1200); tone(880, 220, 0.14, 'sawtooth', 0.15); },
  bigcrit: () => { noise(0.2, 0.4, 600); tone(1200, 120, 0.25, 'sawtooth', 0.2); tone(80, 40, 0.25, 'sine', 0.4); },
  kill: () => { noise(0.12, 0.25, 900); tone(300, 60, 0.15, 'square', 0.12); },
  bosskill: () => { noise(0.6, 0.4, 200); tone(200, 30, 0.8, 'sawtooth', 0.25); arp([523, 659, 784, 1047], 0.09, 'square', 0.12, 0.2); },
  coin: () => tone(1320 + Math.random() * 200, 1760, 0.06, 'square', 0.06),
  drop: () => arp([660, 990], 0.05, 'triangle', 0.15),
  epic: () => arp([523, 659, 784, 1047, 1319], 0.06, 'triangle', 0.2, 0.18),
  hurt: () => { noise(0.15, 0.35, 300); tone(160, 60, 0.18, 'sawtooth', 0.2); },
  block: () => { tone(700, 500, 0.08, 'square', 0.15); noise(0.05, 0.15, 3000); },
  break: () => { noise(0.18, 0.3, 500); tone(400, 100, 0.15, 'square', 0.12); },
  parry: () => { tone(1568, 1568, 0.18, 'triangle', 0.25); tone(2093, 2093, 0.25, 'triangle', 0.15, 0.04); noise(0.08, 0.3, 4000); },
  dodge: () => tone(400, 900, 0.1, 'triangle', 0.12),
  warn: () => { tone(880, 880, 0.08, 'square', 0.12); tone(880, 880, 0.08, 'square', 0.12, 0.12); },
  whoosh: () => noise(0.09, 0.12, 2000),
  heavy: () => { noise(0.25, 0.3, 200); tone(120, 50, 0.3, 'sawtooth', 0.2); },
  frenzy: () => arp([392, 523, 659, 784], 0.05, 'sawtooth', 0.12),
  level: () => arp([523, 659, 784, 1047, 784, 1047], 0.08, 'square', 0.15, 0.16),
  phase: () => { tone(110, 55, 0.5, 'sawtooth', 0.25); noise(0.4, 0.2, 200); },
  zap: () => { noise(0.15, 0.25, 3000); tone(1800, 200, 0.15, 'sawtooth', 0.1); },
  smash: () => { noise(0.25, 0.4, 150); tone(90, 30, 0.3, 'sine', 0.5); },
  heal: () => arp([523, 659, 784], 0.06, 'triangle', 0.15, 0.2),
  barrier: () => tone(300, 900, 0.25, 'triangle', 0.2),
  ignite: () => noise(0.4, 0.25, 400),
  freeze: () => { tone(2000, 1200, 0.3, 'triangle', 0.12); noise(0.2, 0.15, 5000); },
  charge: () => tone(900, 1200, 0.05, 'triangle', 0.06),
  clear: () => arp([659, 784, 1047], 0.07, 'triangle', 0.15, 0.15),
  door: () => { noise(0.3, 0.15, 300); tone(90, 70, 0.3, 'triangle', 0.25); },
  boon: () => arp([784, 988, 1175, 1568], 0.06, 'triangle', 0.15, 0.2),
  chest: () => { arp([523, 784, 1047, 1568], 0.05, 'square', 0.12, 0.15); noise(0.2, 0.15, 2000); },
  tap: () => tone(300, 200, 0.05, 'square', 0.1),
  crack: () => { noise(0.2, 0.3, 300); tone(150, 60, 0.2, 'square', 0.15); },
  pop: () => tone(900, 300, 0.08, 'sine', 0.2),
  dig: () => noise(0.15, 0.2, 400),
  squeak: () => tone(1800, 2400, 0.06, 'square', 0.06),
  ui: () => tone(660, 660, 0.04, 'square', 0.08),
  deny: () => tone(160, 120, 0.1, 'square', 0.12),
  salvage: () => { noise(0.1, 0.2, 2000); arp([880, 660], 0.05, 'triangle', 0.1); },
  death: () => { tone(330, 55, 1.2, 'sawtooth', 0.25); noise(0.6, 0.2, 200); },
  victory: () => arp([523, 659, 784, 1047, 784, 1047, 1319, 1568], 0.1, 'square', 0.15, 0.2),
  toast: () => tone(1046, 1046, 0.05, 'triangle', 0.08),
  // transitions + juice
  thud: () => { noise(0.18, 0.35, 120); tone(70, 40, 0.2, 'sine', 0.5); },
  creak: () => { tone(180, 260, 0.35, 'sawtooth', 0.05); tone(120, 150, 0.3, 'triangle', 0.08, 0.05); },
  step: () => { noise(0.05, 0.18, 400); tone(90, 60, 0.06, 'sine', 0.25); },
  descend: () => { tone(55, 45, 1.2, 'triangle', 0.18); noise(0.9, 0.05, 1500); },
  land: () => { noise(0.15, 0.25, 200); tone(80, 50, 0.15, 'sine', 0.35); },
  rumble: () => { noise(0.8, 0.25, 80); tone(45, 35, 0.8, 'sawtooth', 0.15); },
  whooshin: () => noise(0.14, 0.12, 2500),
  stamp: () => { noise(0.1, 0.35, 300); tone(140, 70, 0.12, 'square', 0.2); arp([784, 1047], 0.06, 'triangle', 0.12, 0.12); },
  tick: () => tone(1500, 1500, 0.02, 'square', 0.04),
  snap: () => { tone(1200, 1800, 0.05, 'square', 0.1); noise(0.04, 0.15, 3000); },
  deal: () => noise(0.06, 0.12, 3000),
  flip: () => { noise(0.04, 0.1, 4000); tone(900, 1200, 0.04, 'triangle', 0.06); },
  pillar: () => { tone(220, 880, 0.6, 'triangle', 0.12); tone(330, 1320, 0.6, 'triangle', 0.08, 0.05); },
  scurry: () => { for (let i = 0; i < 4; i++) noise(0.03, 0.08, 2500, i * 0.06); },
  flap: () => { noise(0.05, 0.1, 900); noise(0.05, 0.1, 900, 0.1); },
  splat: () => { noise(0.12, 0.25, 300); tone(200, 80, 0.12, 'sine', 0.25); },
  wisp: () => tone(1400, 2200, 0.3, 'sine', 0.06),
  aura: () => tone(60, 120, 0.5, 'sawtooth', 0.12),
  burst: () => { noise(0.3, 0.35, 150); tone(160, 40, 0.35, 'sawtooth', 0.2); },
  pebble: () => tone(1800 + Math.random() * 600, 1200, 0.03, 'square', 0.03),
  boss: () => { tone(65, 65, 1.2, 'sawtooth', 0.25); tone(98, 98, 1.2, 'sawtooth', 0.15, 0.3); },
};

export function sfx(name) {
  if (!enabled || !ac || ac.state !== 'running' || !SFX[name]) return;
  const now = performance.now();
  if (now - (last[name] || 0) < 35) return; // don't stack the same sound
  last[name] = now;
  try { SFX[name](); } catch { /* ignore */ }
}

// ---- music: tiny step sequencer. registerMusic(id, { bpm, root: Hz, lead: [semitone|null ×N], bass: [...], leadType, bassType,
// vol, scale? }) loops forever; one pattern per biome id (0 = none). setMusic(id) switches (de-duplicated), cheap to call every frame.
const MUSIC = {};
let musicId = 0, musicStep = 0, musicNext = 0, musicTimer = null;
export function registerMusic(id, pattern) { MUSIC[id] = pattern; }
export function setMusic(id) {
  id = id || 0;
  if (id === musicId) return;
  musicId = id; musicStep = 0; musicNext = 0;
}
function musicTick() {
  const m = MUSIC[musicId];
  if (!ac || !enabled || ac.state !== 'running' || !m) { musicNext = 0; return; }
  const sd = 60 / m.bpm / 2, now = ac.currentTime;
  if (!musicNext || musicNext < now - 0.5) musicNext = now + 0.05;
  while (musicNext < now + 0.25) {
    const i = musicStep % m.lead.length, d = musicNext - now, vol = (m.vol ?? 0.5);
    const hz = (n, oct = 1) => m.root * 2 ** (n / 12) * oct;
    const l = m.lead[i], b = m.bass[musicStep % m.bass.length];
    if (l != null) tone(hz(l, 2), hz(l, 2), sd * 0.9, m.leadType || 'square', 0.05 * vol, d);
    if (b != null) tone(hz(b, 0.5), hz(b, 0.5), sd * 1.7, m.bassType || 'triangle', 0.1 * vol, d);
    if (m.perc && m.perc[i % m.perc.length]) noise(0.04, 0.05 * vol, 6000, d);
    musicStep++; musicNext += sd;
  }
}
setInterval(musicTick, 80);
