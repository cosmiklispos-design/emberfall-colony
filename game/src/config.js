// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on screen size.
// The map is a 16x10 plot grid (64 px a plot) at the left, a 256 px sidebar at the right,
// and a 72 px HUD bar across the top.

export const FIELD = { width: 1280, height: 720 };

export const MAP = { x: 0, y: 72, cols: 16, rows: 10, tile: 64 };
export const SIDEBAR = { x: 1024, width: 256 };
export const HUD = { height: 72 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Real seconds in one game day at 1x speed. */
export const DAY_LENGTH = 30;
/** Days in each season: Spring, Summer, Autumn, Winter, then the cycle repeats. */
export const SEASON_LENGTH = 5;
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];

export const START_RESOURCES = { wood: 40, stone: 20, food: 60, gold: 10 };
export const START_COLONISTS = 5;
export const FOOD_PER_COLONIST_PER_DAY = 1;
export const HUNGER_LIMIT_DAYS = 2;
export const SETTLER_FOOD_MIN = 20;

export const COLONIST_SPEED = 70;
export const WORK_CHOP_SECONDS = 3;
export const WORK_MINE_SECONDS = 4;
export const WORK_FARM_SECONDS = 8;
export const WORK_BUILD_SECONDS = 6;
export const CHOP_YIELD = 8;
export const MINE_YIELD = 8;
export const FARM_YIELD = 3;
export const MINE_BUILDING_YIELD = 6;
export const LUMBER_YIELD = 6;
export const WORKSHOP_WOOD_IN = 4;
export const WORKSHOP_GOLD_OUT = 3;
export const WELL_FARM_BONUS = 1;

/** What each building costs, in resources. */
export const BUILDINGS = {
  farm: { name: 'Farm', key: '1', cost: { wood: 10 }, desc: 'Grows food each work cycle' },
  mine: { name: 'Mine', key: '2', cost: { wood: 15, stone: 10 }, desc: 'Digs stone each work cycle' },
  lumber: { name: 'Lumber Camp', key: '3', cost: { wood: 10 }, desc: 'Cuts timber each work cycle' },
  house: { name: 'House', key: '4', cost: { wood: 20, stone: 10 }, desc: '+2 settlers can live here' },
  workshop: { name: 'Workshop', key: '5', cost: { wood: 25, stone: 15 }, desc: 'Turns 4 wood into 3 gold' },
  well: { name: 'Well', key: '6', cost: { stone: 10 }, desc: 'Nearby farms grow +1 food' },
};
export const BUILD_ORDER = ['farm', 'mine', 'lumber', 'house', 'workshop', 'well'];
export const HOUSE_CAPACITY = 2;

export const COLONIST_NAMES = [
  'Mira', 'Bram', 'Sef', 'Liora', 'Tam', 'Odo',
  'Wren', 'Kess', 'Jor', 'Pella', 'Ash', 'Nia',
  'Rook', 'Faye', 'Hob', 'Sable', 'Pip', 'Moss',
];
export const COLONIST_COLORS = [
  '#e5534b', '#4fc3f7', '#f2c94c', '#9b7ede', '#58c98a', '#f28c4a',
  '#e56ba0', '#6bc5d8', '#b5d94a', '#d8a05a', '#7ee0c2', '#c98af0',
];

export const PALETTE = {
  backdrop: '#141a14',
  hud: '#1e261e',
  hudLine: '#31402f',
  meadowA: '#5d9b4a',
  meadowB: '#548f43',
  forest: '#2f6b2e',
  forestFloor: '#3f7d38',
  rock: '#8d8d94',
  rockFloor: '#6f6f78',
  pond: '#3f7fa8',
  pondDeep: '#2f6a90',
  path: '#a8895a',
  stockpile: '#7a5a34',
  stockpileRoof: '#a03d2d',
  farmSoil: '#7a5230',
  farmCrop: '#8fce62',
  mineStone: '#7d7d88',
  mineDark: '#3a3a42',
  lumberWood: '#8a6a3e',
  houseWall: '#d8c49a',
  houseRoof: '#b0492f',
  workshopWall: '#9a8a6a',
  wellStone: '#9a9aa2',
  panel: '#20291f',
  panelLine: '#3a4a38',
  text: '#eef1e4',
  muted: '#9aa78f',
  gold: '#f2c94c',
  danger: '#e5534b',
  good: '#58c98a',
  buildGhost: 'rgba(242, 201, 76, 0.45)',
  buildBad: 'rgba(229, 83, 75, 0.45)',
  night: 'rgba(10, 16, 48, 0.18)',
  winterTint: 'rgba(220, 235, 255, 0.10)',
  autumnTint: 'rgba(214, 138, 44, 0.08)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'emberfall-colony.best';
