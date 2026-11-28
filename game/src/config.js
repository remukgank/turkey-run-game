// Gobble Run tuning: every number and colour the game runs on, in one place.
// The playfield is a fixed 1280x720 logical area; render.js scales it to the
// window, so no rule below depends on the player's screen size.

export const FIELD = { width: 1280, height: 720, groundY: 622 };

/** The simulation's fixed step, in seconds: 60 updates a second at any refresh rate. */
export const STEP = 1 / 60;

/** How far one metre of the escape is, in playfield pixels. */
export const METRE = 46;

/** The turkey reaches Freedom Forest, and escapes, at this distance in metres. */
export const ESCAPE_METRES = 1000;

export const TURKEY = {
  x: 318, // the turkey's fixed screen anchor; the world scrolls past it
  width: 86,
  standHeight: 66,
  duckHeight: 42,
  gravity: 2350,
  jumpVelocity: 1020,
  fastFall: 3400,
  invulnerable: 1.25,
  stumbleSeconds: 0.65,
};

export const RUN = {
  baseSpeed: 302, // px/s at the start of stage 1
  speedPerStage: 44, // each stage runs faster
  sprintBonus: 74, // holding right / D
  brakeBonus: 96, // holding left / A (never below minSpeed)
  minSpeed: 196,
  mudDrag: 0.45, // speed multiplier while splashing through mud
};

export const FARMER = {
  startGap: 250, // px behind the turkey when the run starts (on screen, visibly chasing)
  maxGap: 560,
  caughtGap: 52, // at or under this, he grabs the turkey
  baseRatio: 0.965, // he runs at this share of the turkey's speed, plus the terms below
  farChaseBonus: 34, // extra pace when he falls behind the visible chase band (~270 px)
  burstSpeed: 96, // extra pace during a SPOTTED! burst
  burstSeconds: 1.6,
  searchRatio: 0.34, // while searching a hiding place he barely gains at all
  hitGain: 138, // px he gains when the turkey crashes into something
  mudGain: 34, // px he gains while the turkey is stuck in mud
  hideSightDrain: 1.15, // seconds of hiding before he loses the trail
};

export const LIVES = 3;

export const STAGES = [
  { name: 'Stage 1 · Farmyard Dawn', until: 350, sky: ['#f7b267', '#f4845f'], far: '#c96f4a', mid: '#a85638' },
  { name: 'Stage 2 · Harvest Orchard', until: 700, sky: ['#f9d976', '#f39f5a'], far: '#b96a35', mid: '#8f4f27' },
  { name: 'Stage 3 · Thanksgiving Kitchen', until: 1000, sky: ['#8a4b2a', '#5d3220'], far: '#4a2a1a', mid: '#38200f' },
];

export const SPAWN = {
  firstDelay: 1.15,
  interval: 1.28, // seconds between hazards in stage 1
  intervalPerStage: 0.17, // stages spawn faster
  minInterval: 0.62,
  intervalJitter: 0.5,
  cornChance: 0.34,
  hideChance: 0.16,
  knifeMinStage: 2,
  ovenMinStage: 3,
};

export const SCORES = { corn: 15, goldenCorn: 50, dodge: 5, sneaky: 25, metre: 1 };

/** How many hazards, pickups and particles can exist at once; pools are allocated once. */
export const POOL = { hazards: 42, pickups: 24, particles: 90, popups: 12 };

export const PALETTE = {
  backdrop: '#241611',
  ground: '#7a4a26',
  groundDark: '#5d3820',
  grass: '#8a9a3b',
  turkeyBody: '#8a5a2e',
  turkeyWing: '#6f4522',
  turkeyHead: '#d9c7a7',
  tail: ['#b3541e', '#d2691e', '#e8a33c', '#a03d2a', '#7a4a26'],
  wattle: '#d93a2b',
  beak: '#f2a71b',
  farmerSkin: '#e8b08a',
  farmerShirt: '#b3402f',
  farmerPants: '#3f5a78',
  farmerHat: '#e0aa3e',
  fence: '#9c6b3f',
  hay: '#e8b93c',
  pumpkin: '#e07b24',
  oven: '#3a3f4a',
  ovenFire: '#ff7b2e',
  knife: '#d7dde6',
  knifeHandle: '#5d3a1e',
  mud: '#4a2f1c',
  corn: '#f7c948',
  goldenCorn: '#ffd94d',
  panel: '#2e1a10',
  panelEdge: '#e8a33c',
  text: '#fff6e8',
  muted: '#d9b48f',
  danger: '#e23b2e',
  safe: '#7fb069',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'gobble-run.best';
