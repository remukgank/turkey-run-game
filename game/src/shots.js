// Staging the screenshot scenes for Gobble Run. The kit's shots.json asks for
// ?shot=start|play|kitchen|end&seed=N; each scene is the real simulation run
// forward with a small autopilot at the controls, so every screenshot is a
// frame the game itself can reach: the title over a trotting turkey, a run
// in the orchard with a knife in the air, a run in the kitchen, and the end
// screen of the escape the autopilot earns (or the catching it suffers).

import { STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 1.4;
const PLAY_SECONDS = 58; // lands in stage 2, the Harvest Orchard
const KITCHEN_SECONDS = 108; // lands in stage 3, the Thanksgiving Kitchen
const END_LIMIT_SECONDS = 220;

/** The autopilot's read of the nearest hazard: duck a knife, jump the rest. */
function autopilot(state) {
  const turkey = state.turkey;
  const input = { dir: 0, jump: false, duck: false };
  let nearest = null;
  for (const h of state.hazards) {
    if (!h.active || h.hideSpot) continue;
    const dx = h.x - (turkey.x + turkey.width);
    if (dx > -h.width && (nearest === null || dx < nearest.dx)) nearest = { h, dx };
  }
  if (nearest !== null) {
    if (nearest.h.kind === 'knife') {
      if (nearest.dx < 300) input.duck = true;
    } else if (nearest.dx < 85 && nearest.dx > -10 && turkey.grounded) {
      input.jump = true;
    }
  }
  return input;
}

function runAutopilot(world, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.state.over) break;
    world.step(STEP, autopilot(world.state), false);
  }
}

/** Run on until a hazard is nicely framed ahead of the turkey (or time out). */
function settleOnAction(world, maxSeconds) {
  const steps = Math.floor(maxSeconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.state.over) return;
    world.step(STEP, autopilot(world.state), false);
    const framed = world.state.hazards.some(
      (h) => h.active && !h.hideSpot && h.x > 620 && h.x < 1180,
    );
    if (framed && world.state.farmer.gap < 340 && world.state.turkey.grounded && !world.state.turkey.ducking) return;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it and
 * the best score to show. Unknown names stage the title.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play' || name === 'kitchen' || name === 'end') {
    runAutopilot(world, name === 'play' ? PLAY_SECONDS : name === 'kitchen' ? KITCHEN_SECONDS : END_LIMIT_SECONDS);
    if (name !== 'end') settleOnAction(world, 7);
    if (world.state.over) return { screen: SCREEN_OVER, best: world.state.score };
    return { screen: name === 'end' ? SCREEN_OVER : SCREEN_PLAY, best: 0 };
  }
  for (let i = 0; i < START_SECONDS / STEP; i += 1) {
    world.step(STEP, { dir: 0, jump: false, duck: false }, true);
  }
  return { screen: SCREEN_TITLE, best: 0 };
}
