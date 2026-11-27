// Versioned save in localStorage (DESIGN §16). Settings are stored separately.
import { migrate, newProfile } from './sim/game.js';

const KEY = 'punkki.save', SKEY = 'punkki.settings';
export const DEFAULT_SETTINGS = { shake: true, sound: true };

export function loadProfile() {
  try { const s = localStorage.getItem(KEY); return s ? migrate(JSON.parse(s)) : newProfile(); }
  catch { return newProfile(); }
}
export function saveProfile(p) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* full or blocked */ } }
export function loadSettings() {
  try { return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(SKEY) || '{}') }; } catch { return { ...DEFAULT_SETTINGS }; }
}
export function saveSettings(s) { try { localStorage.setItem(SKEY, JSON.stringify(s)); } catch { /* ignore */ } }

// Export/import code: UTF-8 safe base64 with a prefix.
export function exportCode(p) {
  const bytes = new TextEncoder().encode(JSON.stringify(p));
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return 'PUNKKI1:' + btoa(bin);
}
export function importCode(code) {
  const s = String(code || '').trim().replace(/^PUNKKI1:/, '');
  const bin = atob(s);
  const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
  const p = JSON.parse(new TextDecoder().decode(bytes));
  if (!p || typeof p !== 'object' || !Array.isArray(p.items) || typeof p.level !== 'number') throw new Error('not a Punkki save');
  return migrate(p);
}
export function wipe() { try { localStorage.removeItem(KEY); } catch { /* ignore */ } }
