// Sprite helpers for content pack A. mirror(): author the left half including the centre column.
export const mirror = rows => rows.map(r => r + [...r].slice(0, -1).reverse().join(''));
// recolour: swap ramp letters (e.g. a potion in three colours)
export const recolor = (rows, map) => rows.map(r => [...r].map(c => map[c] ?? c).join(''));
