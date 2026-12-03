// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward
// from a fresh colony for a fixed number of steps, steered by a simple mayor autopilot
// (whenever it can afford one, it founds the next building on the closest suitable plot),
// so each frame is what a real game looks like and the same seed always gives the same frame.
import { BUILD_ORDER, MAP, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 105;
const MAYOR_EVERY_SECONDS = 3;
const END_DAYS = 40;
/** A varied settlement, not a monoculture: the mayor caps each kind it founds. */
const MAYOR_CAPS = { farm: 4, mine: 2, lumber: 2, house: 2, workshop: 1, well: 1 };

/** The closest suitable plot for `kind`: a rock plot for a Mine, meadow otherwise. */
function findPlot(colony, kind) {
  const state = colony.state;
  let best = -1;
  let bestDist = Infinity;
  for (let i = 0; i < state.plots.length; i += 1) {
    const plot = state.plots[i];
    if (plot.building || plot.rubble) continue;
    if (kind === 'mine' && plot.terrain !== 'rock') continue;
    if (kind !== 'mine' && plot.terrain !== 'meadow') continue;
    const cx = MAP.x + (i % MAP.cols) * MAP.tile + MAP.tile / 2;
    const cy = MAP.y + Math.floor(i / MAP.cols) * MAP.tile + MAP.tile / 2;
    const d = Math.abs(cx - state.stockpileAt.x) + Math.abs(cy - state.stockpileAt.y);
    if (d < bestDist) { bestDist = d; best = i; }
  }
  return best;
}

/** One mayor move: found the next building, rotating through the kinds so the settlement
 *  grows varied, and never past the cap for a kind. */
let mayorNext = 0;
function mayorBuild(colony) {
  for (let attempt = 0; attempt < BUILD_ORDER.length; attempt += 1) {
    const kind = BUILD_ORDER[mayorNext % BUILD_ORDER.length];
    mayorNext += 1;
    const have = colony.state.plots.filter((p) => p.building && p.building.kind === kind).length;
    if (have >= MAYOR_CAPS[kind]) continue;
    const plot = findPlot(colony, kind);
    if (plot >= 0 && colony.placeBuilding(plot, kind, false)) return;
  }
}

function runSeconds(colony, seconds, withMayor) {
  const steps = Math.round(seconds / STEP);
  let sinceMayor = 0;
  for (let i = 0; i < steps; i += 1) {
    if (colony.state.gameOver) break;
    colony.step(STEP);
    if (withMayor) {
      sinceMayor += STEP;
      if (sinceMayor >= MAYOR_EVERY_SECONDS) {
        sinceMayor = 0;
        mayorBuild(colony);
      }
    }
  }
}

/**
 * Set `colony` to the named scene (start, play or end; any other name is start) and return
 * the screen to draw over it and the best score to show.
 */
export function stageShot(name, colony) {
  colony.reset();
  if (name !== 'play' && name !== 'end') {
    runSeconds(colony, START_SECONDS, false);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    runSeconds(colony, PLAY_SECONDS, true);
    // The build menu open over the map, a Farm card chosen, its ghost on a meadow plot.
    const state = colony.state;
    state.menuOpen = true;
    state.buildChoice = 'farm';
    state.hovered = findPlot(colony, 'farm');
    return { screen: SCREEN_PLAY, best: colony.state.score };
  }
  // End: a thriving colony first, then blight kills the farms and the food runs out.
  runSeconds(colony, 5 * 30, true);
  colony.state.blight = true;
  colony.state.resources.food = 0;
  colony.state.menuOpen = false;
  colony.state.buildChoice = null;
  const cap = END_DAYS * 30 / STEP;
  for (let i = 0; i < cap; i += 1) {
    if (colony.state.gameOver) break;
    colony.step(STEP);
  }
  return { screen: SCREEN_OVER, best: colony.state.score };
}
