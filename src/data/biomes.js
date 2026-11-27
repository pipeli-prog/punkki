// Biome registry (DESIGN §10). Each biome registers itself from src/content/biomeN/biome.js:
//   BIOMES[n] = { name, pool: [[enemyId, weight, fromRoom]], elites, mini, boss, set, goblinGold, bg, ambient }
export const BIOMES = {};

// The Abyss (after biome 8): endless, a mix of every biome. Content pack B fills it (content/abyss/abyss.js):
//   ABYSS = { name, pool (all biomes), elites, mini, boss, bossPool(), pickBoss(rng, nth), miniPool, set, sets, bg:'abyss', ambient:'abyss', music }
// Backgrounds take opts { doors: 1|2, depth: abyss room count } (darker with depth). Run mode lives in content/modes (agent D).
export const ABYSS = {};
