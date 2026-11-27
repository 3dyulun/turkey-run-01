// Every tuning number, colour and stage in one place. The playfield is a fixed
// 1280x720 logical area; the camera scrolls across each stage's world, so no rule
// below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 664 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The turkey: a running bird that jumps, ducks and hides. */
export const PLAYER = {
  width: 56,
  height: 64,
  duckHeight: 36,
  maxSpeed: 350,
  accel: 2600,
  friction: 2200,
  jumpSpeed: 780,
  gravity: 2000,
  coyote: 0.1,
  buffer: 0.12,
  invulnerable: 1.6,
};

/** The farmer: slower than a sprinting turkey, faster than a walking one. */
export const FARMER = {
  width: 62,
  height: 100,
  patrolSpeed: 120,
  chaseSpeed: 305,
  searchSpeed: 170,
  sight: 460,
  loseSight: 700,
  throwRange: 520,
  throwCooldown: 2.4,
  searchTime: 2.6,
  haySearchTime: 1.2,
};

export const LIVES = 3;
export const CORN_POINTS = 10;
export const FEATHER_POINTS = 50;
export const STAGE_BONUS = 250;
/** Pixels of ground covered per foot of distance on the HUD. */
export const PX_PER_FOOT = 12;

/**
 * The three stages of the escape: farmyard, barn, kitchen. Each is a run of
 * `length` pixels ending in a gate; the last gate is the forest and freedom.
 * `hot` names the burning hazard of the stage (none in the farmyard).
 */
export const STAGES = [
  {
    name: 'Farmyard',
    length: 2600,
    hot: 'none',
    obstacles: ['fence', 'bale', 'pumpkin'],
    skyTop: '#f7b267',
    skyBot: '#f4845f',
    sun: '#ffd97a',
    hillFar: '#c96f4a',
    hillNear: '#a85b3f',
    ground: '#7a4a26',
    groundTop: '#b0713c',
    accent: '#e9c46a',
  },
  {
    name: 'Barn',
    length: 2900,
    hot: 'stove',
    obstacles: ['bale', 'pitchfork', 'crate'],
    skyTop: '#8d5a3b',
    skyBot: '#5c3a2e',
    sun: '#f2c14e',
    hillFar: '#4a2c22',
    hillNear: '#3a211a',
    ground: '#6b4423',
    groundTop: '#96683a',
    accent: '#e8a33c',
  },
  {
    name: 'Kitchen',
    length: 3100,
    hot: 'oven',
    obstacles: ['pot', 'crate', 'pan'],
    skyTop: '#3e3a5c',
    skyBot: '#7a4a5e',
    sun: '#f7d774',
    hillFar: '#2e2a44',
    hillNear: '#241f33',
    ground: '#5a3d2b',
    groundTop: '#8a5f3d',
    accent: '#f4845f',
  },
];

/** Falling autumn leaves that drift across the farmyard and barn. */
export const LEAF = { count: 26, speed: 26, sway: 40 };

export const PALETTE = {
  backdrop: '#241a12',
  turkeyBody: '#8a5230',
  turkeyDark: '#6b3d20',
  turkeyTail: ['#a0522d', '#d2691e', '#e8a33c', '#c96f4a', '#f2c14e'],
  turkeyHead: '#e8e0d0',
  turkeyBeak: '#f2a541',
  turkeyWattle: '#e5534b',
  farmerShirt: '#4a7c59',
  farmerOveralls: '#3b5bdb',
  farmerSkin: '#e8b88a',
  farmerHat: '#e9c46a',
  farmerBeard: '#d8d8d8',
  knifeBlade: '#dfe6ee',
  knifeHandle: '#5c3a21',
  corn: '#f2c94c',
  cornHusk: '#7fb069',
  feather: '#ffd97a',
  hay: '#e9c46a',
  hayDark: '#c9a227',
  panel: '#2a1c12',
  panelEdge: '#e9c46a',
  text: '#fff3e0',
  muted: '#d8b48f',
  danger: '#e5534b',
  gate: '#7fb069',
};

/** System fonts only: the game ships no font files and makes no network request. */
export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'gobble-escape.best';
