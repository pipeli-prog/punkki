// Sprite art. See gfx/sprite.js for the character legend.

export const ENEMY = {
};

export const PROP = {
  torch: [
    '..O..',
    '.OOO.',
    '.OyO.',
    '..O..',
    '.FFF.',
    '..f..',
    '..f..',
    '..f..',
  ],
};

export const ICON = {
  heart: ['.RR...RR.', 'RRRR.RRRR', 'RRRRRRRRR', 'RRRRRRRRR', '.RRRRRRR.', '..RRRRR..', '...RRR...', '....R....'],
  coin: ['..GGGG..', '.GGGGGG.', 'GGGgGGGG', 'GGGgGGGG', 'GGGgGGGG', 'GGGgGGGG', '.GGGGGG.', '..GGGG..'],
  gem: ['..BBBBB..', '.BBwBBBB.', 'BBBBBBBBB', '.BBBBBBB.', '..BBBBB..', '...BBB...', '....B....'],
  shard: ['...V...', '..VVV..', '.VVwVV.', 'VVVVVVV', '.VVVVV.', '..VVV..', '...V...'],
  shield: ['.SSSSSSSS.', 'SSBBBBBBSS', 'SSBBBBBBSS', 'SSBBwBBBSS', 'SSBBBBBBSS', '.SSBBBBSS.', '.SSBBBBSS.', '..SSBBSS..', '...SSSS...', '....SS....'],
  skull: ['.WWWWWWW.', 'WWWWWWWWW', 'WWkkWkkWW', 'WWkkWkkWW', 'WWWWkWWWW', '.WWWWWWW.', '..WkWkW..'],
  skullSmall: ['.WWW.', 'WkWkW', 'WWWWW', '.WkW.'],
  sword: [
    '..........WW',
    '.........WWW',
    '........WWW.',
    '.......WWW..',
    '......WWW...',
    '.....WWW....',
    '..G.WWW.....',
    '...GWW......',
    '...GG.......',
    '..f.GG......',
    '.f..........',
    'f...........',
  ],
  tabSword: ['.......WW', '......WWW', '.....WWW.', '....WWW..', '.G.WWW...', '..GWW....', '..GG.....', '.f..G....', 'f........'],
  hammer: ['.SSSSS....', 'SSSSSSS...', '.SSSSS....', '...fF.....', '....fF....', '.....fF...', '......fF..', '.......fF.', '........f.'],
  scroll: ['.FFFFFFF.', 'FWWWWWWWF', '.WkWWWkW.', '.WWkkkWW.', '.WWWWWWW.', '.WkWWWWW.', 'FWWWWWWWF', '.FFFFFFF.'],
  mend: ['..MMM..', '..MMM..', 'MMMMMMM', 'MMMMMMM', 'MMMMMMM', '..MMM..', '..MMM..'],
  zap: ['....GG..', '...GG...', '..GG....', '.GGGGGG.', '....GG..', '...GG...', '..GG....', '.G......'],
  lock: ['..SSS..', '.S...S.', '.S...S.', 'GGGGGGG', 'GGGkGGG', 'GGGkGGG', 'GGGGGGG'],
};

// ---------------------------------------------------------------- milestone 1 additions
Object.assign(ENEMY, {
  chest: [
    '..FFFFFFFFFFFFFF..',
    '.FFFFFFFFFFFFFFFF.',
    'FFGFFFFFFFFFFFFGFF',
    'FFGFFFFFFFFFFFFGFF',
    'GGGGGGGGGGGGGGGGGG',
    'ffGffffGGGGffffGff',
    'FFGFFFFGkkGFFFFGFF',
    'FFGFFFFGkkGFFFFGFF',
    'FFGFFFFFGGFFFFFGFF',
    'FFGFFFFFFFFFFFFGFF',
    'FFGFFFFFFFFFFFFGFF',
    'GGGGGGGGGGGGGGGGGG',
  ],
  chestOpen: [
    '.ffffffffffffffff.',
    'FfffffffffffffffFF',
    'FFFFFFFFFFFFFFFFFF',
    'kyyyGyyyyyyGyyyyyk',
    'GGGGGGGGGGGGGGGGGG',
    'ffGffffGGGGffffGff',
    'FFGFFFFGkkGFFFFGFF',
    'FFGFFFFGkkGFFFFGFF',
    'FFGFFFFFGGFFFFFGFF',
    'FFGFFFFFFFFFFFFGFF',
    'FFGFFFFFFFFFFFFGFF',
    'GGGGGGGGGGGGGGGGGG',
  ],
  goblin: [
    '.......MMM.........',
    'MM....MMMMM....MM..',
    '.MMM.MMMMMMM.MMM...',
    '..MMMMMMMMMMMMM....',
    '....MMeMMMeMMM.....',
    '....MMMMMMMMMM.....',
    '.....MwkwkwMM...GG.',
    '......MMMMMM...GGGG',
    '....FFFFFFFF..GGGGG',
    '...FFFFFFFFFFGGyGGG',
    '..MFFFFFFFFFMGGGGGG',
    '..MMFFFFFFFF.GGGGG.',
    '....FFF..FFF..GGG..',
    '....MM....MM.......',
  ],
});

Object.assign(ICON, {
  // weapon types
  dagger: ['.........WW', '........WWW', '.......WWW.', '......WWW..', '..G..WWW...', '...GWWW....', '...GGW.....', '..F.GG.....', '.F.........', 'F..........'],
  spear: ['.........WW.', '........WWWW', '.......WWWW.', '........WW..', '......F.....', '.....F......', '....F.......', '...F........', '..F.........', '.F..........', 'F...........'],
  axe: ['...WW.F.', '..WWWWF.', '.WWWWWF.', 'WWWWWWF.', '.WWWWWF.', '..WWWWF.', '...WW.F.', '......F.', '......F.', '......F.', '.....FF.'],
  bow: ['FF..........', '.FFF.......w', '..F.FF...w..', '..F...FFw...', '...F...wF...', '...F..w..F..', '....Fw...F..', '....wF...F..', '...w..F..F..', '..w....FF...', '.w..........'],
  knuckles: ['.GG.GG.GG.GG.', 'GkkGkkGkkGkkG', 'GkkGkkGkkGkkG', '.GGGGGGGGGGG.', '..GGGGGGGGG..', '...GGGGGGG...'],
  staff: ['.........BB.', '........BwBB', '........BBBB', '.......FBBB.', '......F.....', '.....F......', '....F.......', '...F........', '..F.........', '.F..........', 'F...........'],
  // armor
  helm: ['...WWWWW...', '..WWWWWWW..', '.WWWWWWWWW.', '.WWWWWWWWW.', 'WWWkkkkkWWW', 'WWWWWkWWWWW', 'WWWWWkWWWWW', '.WWW...WWW.'],
  chest: ['..FF....FF..', '.FFFF..FFFF.', 'FFFFFFFFFFFF', 'FFFFFFFFFFFF', '.FFFFFFFFFF.', '.FFFGGGGFFF.', '.FFFFFFFFFF.', '.FFFFFFFFFF.', '.FFFF..FFFF.'],
  gloves: ['..F.F.F...', '.FFFFFFF..', '.FFFFFFF.F', '.FFFFFFFFF', '.FFFFFFFF.', '..FFFFFF..', '..WWWWWW..', '..FFFFFF..'],
  boots: ['..FFFF....', '..FFFF....', '..FFFF....', '..WWWW....', '..FFFFFF..', '.FFFFFFFFF', '.FFFFFFFFF', '.ffffffff.'],
  charm: ['.G.....G.', '..G...G..', '...G.G...', '....G....', '...RRR...', '..RRwRR..', '..RRRRR..', '...RRR...', '....R....'],
  // set 1 pieces
  // skills
  smash: ['G...G...G', '.G..y..G.', '..GyyyG..', '.GyywyyG.', 'GyywwwyyG', '.GyywyyG.', '..GyyyG..', '.G..y..G.', 'G...G...G'],
  ignite: ['...O....', '...OO...', '..OOO.O.', '.OOOOOO.', '.OOyOOOO', 'OOyyyOOO', 'OOyyyyOO', '.OOyyOO.', '..OOOO..'],
  freeze: ['....B....', '.B..B..B.', '..B.B.B..', '...BBB...', 'BBBBwBBBB', '...BBB...', '..B.B.B..', '.B..B..B.', '....B....'],
  barrier: ['...BBBB...', '.BBBBBBBB.', '.BwBBBBBB.', 'BBwBBBBBBB', 'BBBBBBBBBB', 'BBBBBBBBBB', '.BBBBBBBB.', '.BBBBBBBB.', '...BBBB...'],
  // boon icons
  clock: ['..WWW..', '.WWkWW.', 'WWWkWWW', 'WWWkkWW', 'WWWWWWW', '.WWWWW.', '..WWW..'],
  book: ['FFFFFF.', 'FWWWWWF', 'FWkkkWF', 'FWWWWWF', 'FWkkWWF', 'FWWWWWF', 'FFFFFFF'],
  star: ['...G...', '..GGG..', 'GGGGGGG', '.GGyGG.', '..GGG..', '.GG.GG.', 'G.....G'],
  boot: ['.FFF...', '.FFF...', '.FFF...', '.FFFFF.', 'FFFFFFF', 'fffffff'],
  drop: ['...R...', '..RRR..', '.RRRRR.', 'RRwRRRR', 'RRRRRRR', '.RRRRR.', '..RRR..'],
  arrow: ['...M...', '..MMM..', '.MMMMM.', 'MMMMMMM', '..MMM..', '..MMM..', '..MMM..'],
  flame: ['..O....', '..OO.O.', '.OOOOO.', 'OOyOOOO', 'OyyyOOO', 'OOyyyOO', '.OOOOO.'],
  wing: ['......W', '....WWW', '..WWWWW', 'WWWWWW.', '.WWWW..', '..WW...'],
  bolt: ['...GG', '..GG.', '.GG..', 'GGGGG', '..GG.', '.GG..', 'GG...'],
  snow: ['W.W.W', '.WWW.', 'WWWWW', '.WWW.', 'W.W.W'],
  // doors / misc
  swords: ['W.........W', '.W.......W.', '..W.....W..', '...W...W...', '....W.W....', '.....W.....', '....W.W....', '.GGW...WGG.', '..G.....G..', '.F.......F.', 'F.........F'],
  eliteSkull: ['.RRRRRRR.', 'RRRRRRRRR', 'RRkkRkkRR', 'RRkeRkeRR', 'RRRRkRRRR', '.RRRRRRR.', '..RkRkR..'],
  chestSmall: ['.FFFFFFF.', 'FFFFFFFFF', 'GGGGkGGGG', 'FFFFkFFFF', 'FFFFFFFFF', 'GGGGGGGGG'],
  fountain: ['...B...', '..BBB..', '.B.B.B.', 'B..B..B', 'SSSSSSS', '.SSSSS.', '..SSS..', '.SSSSS.'],
  question: ['.GGGG.', 'GG..GG', '....GG', '...GG.', '..GG..', '......', '..GG..'],
  cog: ['....W....', '.W.WWW.W.', '..WWWWW..', '.WWW.WWW.', 'WWW...WWW', '.WWW.WWW.', '..WWWWW..', '.W.WWW.W.', '....W....'],
  bag: ['..FFF..', '...F...', '.FFFFF.', 'FFFFFFF', 'FFFGFFF', 'FFFFFFF', '.FFFFF.'],
  token: ['..VVV..', '.VVGVV.', 'VVGGGVV', 'VGGVGGV', 'VVGGGVV', '.VVGVV.', '..VVV..'],
});
// a key per armor slot for the set-piece icons
export const SET_ICON = {}; // setId -> { helm, chest, gloves, boots } icon names (content packs fill it)
