// Sparkwheel GP: every tuning number in one place.

export const VIEW = {
  width: 1280,
  height: 720,
  groundWidth: 960,
  groundHeight: 540,
  fov: (68 * Math.PI) / 180,
};

export const FOCAL = VIEW.width / 2 / Math.tan(VIEW.fov / 2);

export const CAMERA = { behind: 122, height: 50, pitch: 0.2, fogStart: 650, fogEnd: 2300 };

export const RACE = { laps: 3, playerSlot: 7, step: 1 / 60, countdown: 3.6 };

export const KART = {
  maxSpeed: 360,
  boostSpeed: 540,
  accel: 290,
  brake: 540,
  coastDrag: 0.45,
  offroadMax: 150,
  dirtMax: 300,
  turnRate: 2.45,
  driftTurn: 1.25,
  grip: 9,
  driftGrip: 2.4,
  radius: 13,
  spinTime: 1.0,
};

export const DRIFT_TIERS = [
  { charge: 0.55, boost: 0.55, color: '#5ad1ff', label: 'SPARK' },
  { charge: 1.3, boost: 0.95, color: '#ffa630', label: 'BLAZE' },
  { charge: 2.2, boost: 1.45, color: '#d66bff', label: 'NOVA' },
];

// Eight original drivers, each with a kart colour that reads at thumbnail size.
export const ROSTER = [
  { name: 'Rook', color: '#e8433a', trim: '#ffd34d' },
  { name: 'Tansy', color: '#2f7fff', trim: '#ffffff' },
  { name: 'Quill', color: '#33c25b', trim: '#1d3b22' },
  { name: 'Odette', color: '#ffc928', trim: '#7a3cff' },
  { name: 'Bram', color: '#9b5cff', trim: '#ffe27a' },
  { name: 'Suki', color: '#ff8a2a', trim: '#2b2b2b' },
  { name: 'Fennel', color: '#ff5fb3', trim: '#ffffff' },
  { name: 'Marlo', color: '#18c9c0', trim: '#ff4f4f' },
];

export const RIVAL_SKILL = [1, 0.985, 0.975, 0.965, 0.955, 0.945, 0.935, 0.925];
