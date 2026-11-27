// Sprite helpers for content pack B. sym(): author the left half (centre column last) and mirror it.
export const sym = half => half.map(r => r + [...r].reverse().slice(1).join(''));
// even-width mirror (no shared centre column)
export const sym2 = half => half.map(r => r + [...r].reverse().join(''));
// recolour: swap characters in rows (for variants)
export const recolor = (rows, map) => rows.map(r => [...r].map(c => map[c] ?? c).join(''));

// register pack-B sprites (so the demo sheet can list them): defineEnemies(ENEMY, { name: rows })
export function defineSprites(target, defs) {
  Object.assign(target, defs);
  const a = (globalThis.__packB ||= []);
  a.push(...Object.keys(defs));
}
