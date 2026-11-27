// Content registry (sim side): one import per content pack. Imported by sim/game.js, so Node tests see it too.
// Parallel work: each biome/pack owns its own folder and adds exactly one line here.
import './biome1/index.js';
import './biome5/index.js';
import './biome2/index.js';
import './biome3/index.js';
import './biome4/index.js';
import './bosses-a/index.js';
import './biome6/index.js';
import '../meta/index.js'; // meta systems: forge, shop, workshop, achievements, candies, skills (agent C)
import './biome7/index.js';
import './biome8/index.js';
import './abyss/index.js';
import './bosses-b/index.js';
import './riftsets/index.js'; // sets 9-10 (integration)
import './modes/index.js';
