// Keyboard and pointer input for Gobble Run.
// Held keys steer the run (faster, slower, duck); the jump key is an edge the
// world consumes once per press; one-shot presses (start, restart, pause) are
// queued as bit flags and taken once by the loop, so a press between frames is
// never lost and never counted twice. The mouse plays too: click or tap to
// jump, hold the lower half of the screen to duck, hold the right edge to
// sprint and the left edge to brake.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const JUMP = new Set(['ArrowUp', 'KeyW', 'Space']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(target) {
  let left = false;
  let right = false;
  let down = false;
  let jumpQueued = false;
  let actions = 0;
  let pointer = null; // { y, x } in fractions of the window while held

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (DOWN.has(event.code)) down = true;
    else if (JUMP.has(event.code)) {
      if (!event.repeat) {
        jumpQueued = true;
        actions |= ACTION_CONFIRM;
      }
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (DOWN.has(event.code)) down = false;
  });
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    down = false;
    pointer = null;
  });

  target.addEventListener('pointerdown', (event) => {
    actions |= ACTION_CONFIRM;
    jumpQueued = true;
    pointer = { x: event.clientX / Math.max(1, window.innerWidth), y: event.clientY / Math.max(1, window.innerHeight) };
  });
  window.addEventListener('pointerup', () => {
    pointer = null;
  });
  window.addEventListener('pointercancel', () => {
    pointer = null;
  });

  return {
    /** -1 braking, 1 sprinting, 0 cruising (keyboard and pointer combined). */
    direction() {
      const fromKeys = (right ? 1 : 0) - (left ? 1 : 0);
      if (fromKeys !== 0 || pointer === null) return fromKeys;
      if (pointer.y > 0.62) return 0; // a low hold ducks instead of steering
      return pointer.x > 0.66 ? 1 : pointer.x < 0.33 ? -1 : 0;
    },
    /** True while the turkey should duck (key held, or a low pointer hold). */
    ducking() {
      return down || (pointer !== null && pointer.y > 0.62);
    },
    /** True once per jump press since the last call. */
    takeJump() {
      const taken = jumpQueued;
      jumpQueued = false;
      return taken;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
