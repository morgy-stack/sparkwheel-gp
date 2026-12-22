// The three original circuits: control points of each closed loop, its dirt shortcut, where the
// item-box rows and boost pads sit (as fractions of a lap) and its colour theme.

export const TRACKS = [
  {
    name: 'Sunpetal Bay',
    blurb: 'Palm-lined seaside loop. A sandy cut skips the twin bends.',
    halfWidth: 82,
    points: [
      [700, 2600], [420, 2100], [450, 1500], [700, 1000], [1150, 800], [1500, 1050], [1600, 1500],
      [1950, 1700], [2350, 1550], [2450, 1100], [2250, 700], [2500, 420], [2850, 600], [2900, 1300],
      [2800, 2000], [2600, 2550], [2100, 2800], [1500, 2700], [1100, 2850],
    ],
    shortcut: [[2445, 1080], [2470, 860], [2480, 640], [2520, 455]],
    itemRows: [0.1, 0.43, 0.74],
    boostPads: [[0.27, -30], [0.6, 30], [0.88, 0]],
    decor: { tall: 'palm', small: 'bush', rock: 'rock' },
    theme: {
      ground: '#58b84a', groundDark: '#3f9a3a', groundLight: '#78cf5c',
      edge: '#e9d79a', outside: [46, 150, 214], outside2: [64, 172, 228],
      road: '#5b5f6b', roadDark: '#4d5160', curbA: '#ffffff', curbB: '#e8433a',
      dirt: '#c9a46a', dirtDark: '#a98652',
      skyTop: '#3d8fe6', skyHorizon: '#bfe6ff', fog: [196, 228, 250],
      hills: '#5fa87a', hillsFar: '#8fc6b8', sun: '#fff6c9',
    },
  },
  {
    name: 'Ember Dunes',
    blurb: 'Canyon sprint under a red sun. Brave the dry wash to cut the S.',
    halfWidth: 80,
    points: [
      [600, 2700], [400, 2200], [600, 1700], [400, 1200], [600, 600], [1100, 400], [1600, 600],
      [1700, 1100], [1400, 1500], [1500, 1950], [2000, 2050], [2300, 1600], [2200, 1000], [2500, 500],
      [2900, 700], [2950, 1500], [2850, 2300], [2500, 2800], [1800, 2900], [1200, 2800],
    ],
    shortcut: [[595, 1690], [640, 1400], [640, 1000], [610, 640]],
    itemRows: [0.07, 0.4, 0.71],
    boostPads: [[0.24, 25], [0.55, -25], [0.86, 0]],
    decor: { tall: 'cactus', small: 'scrub', rock: 'mesa' },
    theme: {
      ground: '#d9a55b', groundDark: '#c48b45', groundLight: '#e8bd78',
      edge: '#b8743d', outside: [196, 120, 70], outside2: [210, 138, 84],
      road: '#6a5a55', roadDark: '#5a4b47', curbA: '#ffffff', curbB: '#2f7fff',
      dirt: '#a8673a', dirtDark: '#8c522c',
      skyTop: '#f07a3a', skyHorizon: '#ffd9a0', fog: [250, 210, 160],
      hills: '#b0543a', hillsFar: '#d98c5c', sun: '#fff0b0',
    },
  },
  {
    name: 'Frostpine Pass',
    blurb: 'Snowy mountain switchbacks. An icy trail shaves the hairpin.',
    halfWidth: 80,
    points: [
      [800, 2700], [400, 2300], [450, 1700], [850, 1450], [700, 1000], [500, 600], [1000, 350],
      [1500, 550], [1650, 1000], [2050, 1200], [2300, 800], [2700, 500], [2950, 900], [2800, 1450],
      [2400, 1700], [2600, 2200], [2350, 2750], [1700, 2850], [1300, 2550],
    ],
    shortcut: [[2790, 1480], [2760, 1750], [2690, 1980], [2620, 2160]],
    itemRows: [0.12, 0.46, 0.79],
    boostPads: [[0.3, 0], [0.62, -28], [0.92, 28]],
    decor: { tall: 'pine', small: 'snowbush', rock: 'ice' },
    theme: {
      ground: '#e9f1f7', groundDark: '#d2e0ec', groundLight: '#ffffff',
      edge: '#b8cfe2', outside: [150, 180, 210], outside2: [168, 196, 224],
      road: '#4f5872', roadDark: '#434b62', curbA: '#ffffff', curbB: '#18a9c9',
      dirt: '#9fc4dd', dirtDark: '#86afcb',
      skyTop: '#5d7fc7', skyHorizon: '#dbe9fb', fog: [214, 228, 246],
      hills: '#8fa6cc', hillsFar: '#b8c8e4', sun: '#ffffff',
    },
  },
];
