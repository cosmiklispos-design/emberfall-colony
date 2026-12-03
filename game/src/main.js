// Boot and the one loop: input is read every frame, the colony advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the map and the events. ?shot=start|play|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady.
import { BEST_KEY, BUILDINGS, MAP, SIDEBAR, STEP } from './config.js';
import { createRandom } from './random.js';
import { createColony } from './colony.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { BUTTONS, MENU, createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const colony = createColony(createRandom(seed));
// The renderer reads these off the state: the colony's live capacity and placement rule.
colony.state.capacity = colony.capacity;
colony.state.canPlace = colony.canPlace;
const state = colony.state;
const renderer = createRenderer(canvas);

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
  const scene = stageShot(name, colony);
  let painted = 0;
  function paint() {
    renderer.draw(state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function plotAt(logical) {
  if (logical.x < MAP.x || logical.x >= MAP.x + MAP.cols * MAP.tile) return -1;
  if (logical.y < MAP.y || logical.y >= MAP.y + MAP.rows * MAP.tile) return -1;
  const gx = Math.floor((logical.x - MAP.x) / MAP.tile);
  const gy = Math.floor((logical.y - MAP.y) / MAP.tile);
  return gy * MAP.cols + gx;
}

function menuCardAt(logical) {
  if (!state.menuOpen) return null;
  for (let i = 0; i < 6; i += 1) {
    const cx = MENU.x + 16 + i * (MENU.cardW + MENU.gap);
    const cy = MENU.y + 36;
    if (logical.x >= cx && logical.x < cx + MENU.cardW && logical.y >= cy && logical.y < cy + MENU.cardH) {
      return ['farm', 'mine', 'lumber', 'house', 'workshop', 'well'][i];
    }
  }
  return null;
}

function inRect(logical, rect) {
  return logical.x >= rect.x && logical.x < rect.x + rect.w && logical.y >= rect.y && logical.y < rect.y + rect.h;
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    colony.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Found your colony: build, gather, and keep your settlers fed.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (state.score > best) {
      best = state.score;
      saveBest(best);
    }
    announce(`The colony has fallen after ${state.day} days. Final score ${state.score}. Best ${best}.`);
  }

  function handleClick(logical) {
    if (inRect(logical, BUTTONS.build)) {
      state.menuOpen = !state.menuOpen;
      if (!state.menuOpen) state.buildChoice = null;
      return;
    }
    if (inRect(logical, BUTTONS.speed)) {
      state.speed = state.speed >= 3 ? 1 : state.speed + 1;
      return;
    }
    if (inRect(logical, BUTTONS.pause)) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    const card = menuCardAt(logical);
    if (card) {
      state.buildChoice = state.buildChoice === card ? null : card;
      return;
    }
    const plot = plotAt(logical);
    if (plot < 0) return;
    if (state.buildChoice) {
      const placed = colony.placeBuilding(plot, state.buildChoice, false);
      if (placed) {
        const kind = state.buildChoice;
        const stillAffordable = Object.entries(BUILDINGS[kind].cost).every(([r, n]) => state.resources[r] >= n);
        if (!stillAffordable) state.buildChoice = null;
      }
      return;
    }
    state.selected = plot;
  }

  function handleKeys() {
    for (const key of input.takeKeys()) {
      if (key === 'menu') {
        state.menuOpen = !state.menuOpen;
        if (!state.menuOpen) state.buildChoice = null;
      } else if (key === 'speed') {
        state.speed = state.speed >= 3 ? 1 : state.speed + 1;
      } else if (key === 'escape') {
        if (state.menuOpen) {
          state.menuOpen = false;
          state.buildChoice = null;
        } else state.selected = -1;
      } else if (key.startsWith('build:')) {
        const kind = key.slice('build:'.length);
        state.menuOpen = true;
        state.buildChoice = state.buildChoice === kind ? null : kind;
      }
    }
  }

  function step() {
    colony.step(STEP * state.speed);
    if (state.gameOver) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      if (actions & ACTION_CONFIRM) {
        input.takeClicks();
        input.takeKeys();
        startGame();
      }
    } else if (screen === SCREEN_PAUSED) {
      if (actions & (ACTION_CONFIRM | ACTION_PAUSE)) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      input.takeClicks();
      input.takeKeys();
    } else {
      if (actions & ACTION_PAUSE) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      }
      handleKeys();
      for (const click of input.takeClicks()) handleClick(renderer.toLogical(click.x, click.y));
      // Hover: which plot the pointer rests on, for the outline and the build ghost.
      const hover = renderer.toLogical(input.mouse.x, input.mouse.y);
      state.hovered = plotAt(hover);
      while (accumulator >= STEP) {
        step();
        accumulator -= STEP;
        if (screen !== SCREEN_PLAY) break;
      }
    }
    renderer.draw(state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting days pass unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Emberfall Colony. Press Space or click to found your colony.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
