// The one palette. Every colour in the game comes from here.
// Ramps go dark -> light (4 steps). Sprites reference ramps by letter (see sprite.js).

export const INK = '#0b0910';
export const WHITE = '#f4efe6';

export const RAMPS = {
  S: ['#1a1626', '#2e2840', '#4a4262', '#6e6790'], // stone
  M: ['#1c3324', '#2f5a33', '#4f8a3c', '#8ec456'], // moss
  F: ['#3a2420', '#5c3a2c', '#8a5a3c', '#b8845a'], // fur / wood
  P: ['#6e2c3c', '#b04a5a', '#e07a7a', '#ffb3a3'], // pink / skin
  R: ['#4a1424', '#9c2a3a', '#e04646', '#ff8a6a'], // red
  G: ['#5c3410', '#a8641c', '#f2a93b', '#ffe58a'], // gold
  B: ['#142650', '#23519c', '#3d8fe0', '#8fd0ff'], // blue
  V: ['#2a1440', '#5a2a8a', '#9a4fd8', '#d89aff'], // violet
  T: ['#103a3a', '#1f7a5c', '#3fc08a', '#a8f0b0'], // teal / slime
  W: ['#4a4050', '#8a8090', '#c8c0c0', '#f4efe6'], // bone / cloth
  O: ['#5c1c10', '#b8441c', '#ff8a2a', '#ffd36a'], // fire
};

// Single colours usable in sprites: char -> colour.
export const SOLIDS = {
  k: INK,
  w: WHITE,
  e: '#ff3b3b', // glowing eye
  y: '#fff27a', // glowing yellow
};

export const RARITY = {
  common: RAMPS.W[2],
  uncommon: RAMPS.M[3],
  rare: RAMPS.B[2],
  epic: RAMPS.V[2],
  legendary: RAMPS.G[2],
  mythical: RAMPS.R[2],
  singularity: WHITE,
};

export const UI = {
  panel: '#17121f',
  panelHi: '#2a2238',
  panelEdge: '#3d3150',
  text: WHITE,
  dim: RAMPS.S[3],
  hp: RAMPS.R[2],
  hpBack: RAMPS.R[0],
  xp: RAMPS.B[2],
  frenzy: RAMPS.O[2],
};
