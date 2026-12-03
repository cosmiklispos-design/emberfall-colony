// Keyboard and pointer input. One-shot presses (start, pause, menu, speed, building keys)
// are queued and taken once by the loop, so a press between two frames is never lost and
// never counted twice. Pointer clicks are queued with their client coordinates; the loop
// converts them into playfield coordinates.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP']);
const BUILD_KEYS = {
  Digit1: 'farm', Digit2: 'mine', Digit3: 'lumber',
  Digit4: 'house', Digit5: 'workshop', Digit6: 'well',
};

export function createInput(target) {
  let actions = 0;
  let keys = [];
  let clicks = [];
  const mouse = { x: 0, y: 0 };

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (CONFIRM.has(event.code)) actions |= ACTION_CONFIRM;
    else if (PAUSE.has(event.code)) actions |= ACTION_PAUSE;
    else if (event.code === 'KeyB') keys.push('menu');
    else if (event.code === 'KeyF') keys.push('speed');
    else if (event.code === 'Escape') keys.push('escape');
    else if (BUILD_KEYS[event.code]) keys.push(`build:${BUILD_KEYS[event.code]}`);
    else return;
    event.preventDefault();
  });
  // A key released while the tab is hidden never sends keyup: nothing here holds keys.
  window.addEventListener('blur', () => {
    keys = [];
  });
  target.addEventListener('pointerdown', (event) => {
    clicks.push({ x: event.clientX, y: event.clientY });
    actions |= ACTION_CONFIRM;
  });
  target.addEventListener('pointermove', (event) => {
    mouse.x = event.clientX;
    mouse.y = event.clientY;
  });

  return {
    mouse,
    /** One-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** One-shot key commands since the last call: menu, speed, escape, build:<kind>. */
    takeKeys() {
      const taken = keys;
      keys = [];
      return taken;
    },
    /** Pointer clicks since the last call, in client coordinates. */
    takeClicks() {
      const taken = clicks;
      clicks = [];
      return taken;
    },
  };
}
