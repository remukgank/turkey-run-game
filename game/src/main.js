// Gobble Run's boot and one game loop: input is read every frame, the world
// advances in fixed 1/60 s steps (several in a slow frame, none in a fast
// one), the renderer paints what is there, and the audio kit answers the
// world's event flags with gobbles, thuds and jingles. The game moves
// between four screens: title, play, paused and game over (caught/escaped).
//
// ?seed=N fixes the farmyard layout. ?shot=start|play|kitchen|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.

import { BEST_KEY, LIVES, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  createWorld, EVENT_CAUGHT, EVENT_CORN, EVENT_ESCAPED, EVENT_GOLDEN,
  EVENT_HIT, EVENT_JUMP, EVENT_SNEAKY, EVENT_SPOTTED, EVENT_STAGE,
} from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped, not replayed. */
const MAX_FRAME = 0.25;
const NO_INPUT = { dir: 0, jump: false, duck: false };

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  const best = name === 'end' ? scene.best : readBest();
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let wasDucking = false;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.wake();
    audio.gobble();
    announce(`Running! ${LIVES} feathers. Reach 1000 metres to escape.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    if (world.state.escaped) {
      audio.escaped();
      announce(`Escaped! Score ${Math.floor(world.state.score)}. Best ${Math.floor(best)}.`);
    } else {
      audio.caught();
      announce(`Caught at ${Math.floor(world.state.metres)} metres. Score ${Math.floor(world.state.score)}. Best ${Math.floor(best)}.`);
    }
  }

  function react(events) {
    if (events & EVENT_JUMP) audio.jump();
    if (events & EVENT_CORN) audio.corn();
    if (events & EVENT_GOLDEN) audio.goldenCorn();
    if (events & EVENT_STAGE) {
      audio.stageUp();
      announce(world.state.banner);
    }
    if (events & EVENT_SNEAKY) {
      audio.sneaky();
      announce('Hidden! The farmer lost your trail.');
    }
    if (events & EVENT_SPOTTED) {
      audio.spotted();
      announce('Spotted! The farmer is sprinting!');
    }
    if (events & EVENT_HIT) {
      audio.hit();
      if (!world.state.over) {
        announce(world.state.lives === 1 ? 'Hit! One feather left!' : `Hit! ${world.state.lives} feathers left.`);
      }
    }
    if (events & (EVENT_CAUGHT | EVENT_ESCAPED)) endGame();
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Running!');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, NO_INPUT, true);
      return;
    }
    const live = {
      dir: input.direction(),
      jump: input.takeJump(),
      duck: input.ducking(),
    };
    if (live.duck && !wasDucking && world.state.turkey.grounded) audio.duck();
    wasDucking = live.duck;
    react(world.step(STEP, live, false));
  }

  function frame(now) {
    requestAnimationFrame(frame);
    // Measure this frame's real length once and reuse it: the accumulator
    // and the background music must both see the same elapsed time. (The
    // old code read now - last after last had already moved, so the music
    // always advanced by one flat step no matter how long the frame took.)
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    accumulator += dt;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
      input.takeJump();
    }
    audio.music(dt, screen === SCREEN_PLAY);
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the farmer win unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Gobble Run. Press Space or click to run.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
