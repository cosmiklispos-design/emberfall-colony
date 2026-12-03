// The colony's rules and state, with no drawing and no browser in it: the plot grid, its
// terrain and buildings, the named colonists and their work, resources, days and seasons,
// dawn events, and the score. step() advances one fixed step; the caller (main.js) scales
// the step by the speed the player picked. Nothing here allocates after createColony returns.
import {
  BUILDINGS, BUILD_ORDER, CHOP_YIELD, COLONIST_COLORS, COLONIST_NAMES, COLONIST_SPEED,
  DAY_LENGTH, FARM_YIELD, FOOD_PER_COLONIST_PER_DAY, HOUSE_CAPACITY, HUNGER_LIMIT_DAYS,
  LUMBER_YIELD, MAP, MINE_BUILDING_YIELD, MINE_YIELD, SEASONS, SEASON_LENGTH,
  SETTLER_FOOD_MIN, START_COLONISTS, START_RESOURCES, WELL_FARM_BONUS,
  WORKSHOP_GOLD_OUT, WORKSHOP_WOOD_IN, WORK_BUILD_SECONDS, WORK_CHOP_SECONDS,
  WORK_FARM_SECONDS, WORK_MINE_SECONDS,
} from './config.js';

const PLOTS = MAP.cols * MAP.rows;
const STOCKPILE_PLOTS = [4 * MAP.cols + 7, 4 * MAP.cols + 8, 5 * MAP.cols + 7, 5 * MAP.cols + 8];

export const JOB_CHOP = 'chop';
export const JOB_MINE = 'mine';
export const JOB_FARM = 'farm';
export const JOB_MINE_BUILDING = 'mine-building';
export const JOB_LUMBER = 'lumber';
export const JOB_WORKSHOP = 'workshop';
export const JOB_BUILD = 'build';
export const JOB_WANDER = 'wander';

function plotX(index) { return (index % MAP.cols) * MAP.tile + MAP.x; }
function plotY(index) { return Math.floor(index / MAP.cols) * MAP.tile + MAP.y; }
function plotCenter(index) { return { x: plotX(index) + MAP.tile / 2, y: plotY(index) + MAP.tile / 2 }; }
function neighbours(index) {
  const gx = index % MAP.cols;
  const gy = Math.floor(index / MAP.cols);
  const out = [];
  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      if (dx === 0 && dy === 0) continue;
      const nx = gx + dx;
      const ny = gy + dy;
      if (nx >= 0 && nx < MAP.cols && ny >= 0 && ny < MAP.rows) out.push(ny * MAP.cols + nx);
    }
  }
  return out;
}

export function createColony(random) {
  const plots = [];
  for (let index = 0; index < PLOTS; index += 1) {
    plots.push({ terrain: 'meadow', building: null, rubble: false, shade: random() });
  }
  for (const index of STOCKPILE_PLOTS) plots[index].terrain = 'stockpile';
  // Two ponds, away from the stockpile.
  let ponds = 0;
  while (ponds < 2) {
    const index = Math.floor(random() * PLOTS);
    if (plots[index].terrain !== 'meadow') continue;
    const gx = index % MAP.cols;
    const gy = Math.floor(index / MAP.cols);
    if (gx >= 6 && gx <= 9 && gy >= 3 && gy <= 6) continue;
    plots[index].terrain = 'pond';
    ponds += 1;
  }
  // Forest and rock, scattered over the meadow.
  let forest = 0;
  while (forest < 16) {
    const index = Math.floor(random() * PLOTS);
    if (plots[index].terrain === 'meadow') { plots[index].terrain = 'forest'; forest += 1; }
  }
  let rock = 0;
  while (rock < 10) {
    const index = Math.floor(random() * PLOTS);
    if (plots[index].terrain === 'meadow') { plots[index].terrain = 'rock'; rock += 1; }
  }

  const state = {
    plots,
    colonists: [],
    resources: { ...START_RESOURCES },
    day: 1,
    dayProgress: 0.25,
    elapsed: 0,
    score: 0,
    log: ['Five settlers found Emberfall at dawn.'],
    menuOpen: false,
    buildChoice: null,
    selected: -1,
    hovered: -1,
    gameOver: null,
    blight: false,
    speed: 1,
    nextColonist: 0,
    stockpileAt: plotCenter(STOCKPILE_PLOTS[0]),
  };
  state.stockpileAt = {
    x: plotX(STOCKPILE_PLOTS[0]) + MAP.tile,
    y: plotY(STOCKPILE_PLOTS[0]) + MAP.tile,
  };

  function season() {
    return SEASONS[Math.floor((state.day - 1) / SEASON_LENGTH) % SEASONS.length];
  }
  function population() { return state.colonists.length; }
  function capacity() {
    let cap = START_COLONISTS;
    for (const plot of plots) {
      if (plot.building && plot.building.kind === 'house' && plot.building.done) cap += HOUSE_CAPACITY;
    }
    return cap;
  }
  function builtCount() {
    let n = 0;
    for (const plot of plots) if (plot.building && plot.building.done) n += 1;
    return n;
  }
  function totalResources() {
    const r = state.resources;
    return r.wood + r.stone + r.food + r.gold;
  }
  function recomputeScore() {
    state.score = state.day * 10 + builtCount() * 15 + population() * 10 + Math.floor(totalResources() / 10);
  }
  function addLog(message) {
    state.log.unshift(message);
    if (state.log.length > 6) state.log.length = 6;
  }

  function spawnColonist() {
    const id = state.nextColonist;
    state.nextColonist += 1;
    const name = COLONIST_NAMES[id % COLONIST_NAMES.length];
    const color = COLONIST_COLORS[id % COLONIST_COLORS.length];
    const c = {
      id, name, color,
      x: state.stockpileAt.x + (random() - 0.5) * 120,
      y: state.stockpileAt.y + (random() - 0.5) * 90,
      state: 'idle',
      job: null,
      carryType: null,
      carryAmount: 0,
      workTimer: 0,
      workTotal: 1,
      targetX: 0,
      targetY: 0,
      hungryDays: 0,
      restTimer: 0,
      wanderTimer: 0,
      bob: random() * Math.PI * 2,
    };
    state.colonists.push(c);
    return c;
  }

  function placeBuilding(plotIndex, kind, free) {
    const plot = plots[plotIndex];
    const def = BUILDINGS[kind];
    if (!plot || !def) return false;
    if (plot.building) return false;
    if (plot.terrain === 'pond' || plot.terrain === 'stockpile') return false;
    if (kind === 'mine' && plot.terrain !== 'rock') return false;
    if (kind !== 'mine' && plot.terrain !== 'meadow' && !plot.rubble) return false;
    if (plot.rubble) {
      if (!free && state.resources.wood < 5) return false;
      if (!free) state.resources.wood -= 5;
      plot.rubble = false;
      plot.terrain = 'meadow';
    }
    if (!free) {
      for (const [res, amount] of Object.entries(def.cost)) {
        if (state.resources[res] < amount) return false;
      }
      for (const [res, amount] of Object.entries(def.cost)) state.resources[res] -= amount;
    }
    plot.building = { kind, progress: 0, done: false, workerId: null };
    return true;
  }

  function canPlace(plotIndex, kind) {
    const plot = plots[plotIndex];
    if (!plot || plot.building) return false;
    if (plot.terrain === 'pond' || plot.terrain === 'stockpile') return false;
    if (kind === 'mine') return plot.terrain === 'rock';
    return plot.terrain === 'meadow' || plot.rubble;
  }

  function clearJob(c) {
    if (c.job && c.job.plot >= 0) {
      const plot = plots[c.job.plot];
      if (plot.building && plot.building.workerId === c.id) plot.building.workerId = null;
    }
    c.job = null;
  }

  function findJob(c) {
    // 1. Unfinished construction, nearest first.
    let best = null;
    let bestDist = Infinity;
    for (let i = 0; i < PLOTS; i += 1) {
      const plot = plots[i];
      if (plot.building && !plot.building.done && plot.building.workerId === null) {
        const centre = plotCenter(i);
        const d = Math.abs(centre.x - c.x) + Math.abs(centre.y - c.y);
        if (d < bestDist) { bestDist = d; best = { kind: JOB_BUILD, plot: i }; }
      }
    }
    if (best) return best;
    // 2. A staffed work site with no worker: farm, mine, lumber camp, workshop.
    const kinds = [JOB_FARM, JOB_MINE_BUILDING, JOB_LUMBER, JOB_WORKSHOP];
    for (const want of kinds) {
      best = null;
      bestDist = Infinity;
      for (let i = 0; i < PLOTS; i += 1) {
        const plot = plots[i];
        if (!plot.building || !plot.building.done || plot.building.workerId !== null) continue;
        const match = (want === JOB_FARM && plot.building.kind === 'farm')
          || (want === JOB_MINE_BUILDING && plot.building.kind === 'mine')
          || (want === JOB_LUMBER && plot.building.kind === 'lumber')
          || (want === JOB_WORKSHOP && plot.building.kind === 'workshop');
        if (!match) continue;
        if (want === JOB_WORKSHOP && state.resources.wood < WORKSHOP_WOOD_IN) continue;
        const centre = plotCenter(i);
        const d = Math.abs(centre.x - c.x) + Math.abs(centre.y - c.y);
        if (d < bestDist) { bestDist = d; best = { kind: want, plot: i }; }
      }
      if (best) {
        plots[best.plot].building.workerId = c.id;
        return best;
      }
    }
    // 3. Raw gathering: the nearest forest, then the nearest rock.
    for (const terrain of ['forest', 'rock']) {
      best = null;
      bestDist = Infinity;
      for (let i = 0; i < PLOTS; i += 1) {
        if (plots[i].terrain !== terrain || plots[i].building) continue;
        const centre = plotCenter(i);
        const d = Math.abs(centre.x - c.x) + Math.abs(centre.y - c.y);
        if (d < bestDist) { bestDist = d; best = { kind: terrain === 'forest' ? JOB_CHOP : JOB_MINE, plot: i }; }
      }
      if (best) return best;
    }
    // 4. Nothing to do: wander to a random meadow plot and rest there a while.
    for (let tries = 0; tries < 12; tries += 1) {
      const i = Math.floor(random() * PLOTS);
      if (plots[i].terrain === 'meadow' && !plots[i].building) {
        return { kind: JOB_WANDER, plot: i };
      }
    }
    return null;
  }

  function startJob(c, job) {
    c.job = job;
    const centre = plotCenter(job.plot);
    c.targetX = centre.x + (random() - 0.5) * 20;
    c.targetY = centre.y + (random() - 0.5) * 20;
    c.state = 'toWork';
  }

  function finishWork(c) {
    const job = c.job;
    const plot = plots[job.plot];
    if (job.kind === JOB_CHOP) {
      if (plot.terrain === 'forest') {
        plot.terrain = 'meadow';
        c.carryType = 'wood';
        c.carryAmount = CHOP_YIELD;
      }
    } else if (job.kind === JOB_MINE) {
      if (plot.terrain === 'rock') {
        plot.terrain = 'meadow';
        c.carryType = 'stone';
        c.carryAmount = MINE_YIELD;
      }
    } else if (job.kind === JOB_FARM) {
      let yieldAmount = FARM_YIELD;
      if (season() === 'Winter') yieldAmount = Math.floor(yieldAmount / 2);
      for (const n of neighbours(job.plot)) {
        const nb = plots[n];
        if (nb.building && nb.building.kind === 'well' && nb.building.done) yieldAmount += WELL_FARM_BONUS;
      }
      // Blight kills the harvest outright, wells included.
      if (state.blight) yieldAmount = 0;
      c.carryType = 'food';
      c.carryAmount = yieldAmount;
    } else if (job.kind === JOB_MINE_BUILDING) {
      c.carryType = 'stone';
      c.carryAmount = MINE_BUILDING_YIELD;
    } else if (job.kind === JOB_LUMBER) {
      c.carryType = 'wood';
      c.carryAmount = LUMBER_YIELD;
    } else if (job.kind === JOB_WORKSHOP) {
      if (state.resources.wood >= WORKSHOP_WOOD_IN) {
        state.resources.wood -= WORKSHOP_WOOD_IN;
        c.carryType = 'gold';
        c.carryAmount = WORKSHOP_GOLD_OUT;
      }
    } else if (job.kind === JOB_BUILD) {
      if (plot.building && !plot.building.done) {
        plot.building.done = true;
        plot.building.workerId = null;
        addLog(`${c.name} finished the ${BUILDINGS[plot.building.kind].name}.`);
        recomputeScore();
      }
    } else if (job.kind === JOB_WANDER) {
      c.wanderTimer = 2 + random() * 3;
    }
    clearJob(c);
    if (c.carryAmount > 0) {
      c.state = 'toStock';
      c.targetX = state.stockpileAt.x + (random() - 0.5) * 60;
      c.targetY = state.stockpileAt.y + (random() - 0.5) * 40;
    } else {
      c.state = 'idle';
    }
  }

  function moveToward(c, dt) {
    const dx = c.targetX - c.x;
    const dy = c.targetY - c.y;
    const dist = Math.hypot(dx, dy);
    const stepLen = COLONIST_SPEED * dt;
    if (dist <= Math.max(stepLen, 4)) {
      c.x = c.targetX;
      c.y = c.targetY;
      return true;
    }
    c.x += (dx / dist) * stepLen;
    c.y += (dy / dist) * stepLen;
    c.bob += dt * 10;
    return false;
  }

  function stepColonist(c, dt) {
    if (c.restTimer > 0) {
      c.restTimer -= dt;
      return;
    }
    if (c.state === 'idle') {
      if (c.wanderTimer > 0) {
        c.wanderTimer -= dt;
        return;
      }
      const job = findJob(c);
      if (job) startJob(c, job);
      return;
    }
    if (c.state === 'toWork') {
      if (moveToward(c, dt)) {
        c.state = 'working';
        const job = c.job;
        if (job.kind === JOB_CHOP) c.workTotal = WORK_CHOP_SECONDS;
        else if (job.kind === JOB_MINE) c.workTotal = WORK_MINE_SECONDS;
        else if (job.kind === JOB_FARM) c.workTotal = WORK_FARM_SECONDS;
        else if (job.kind === JOB_MINE_BUILDING) c.workTotal = WORK_MINE_SECONDS;
        else if (job.kind === JOB_LUMBER) c.workTotal = WORK_CHOP_SECONDS;
        else if (job.kind === JOB_WORKSHOP) c.workTotal = WORK_FARM_SECONDS;
        else if (job.kind === JOB_BUILD) c.workTotal = WORK_BUILD_SECONDS;
        else c.workTotal = 1;
        c.workTimer = c.workTotal;
      }
      return;
    }
    if (c.state === 'working') {
      c.workTimer -= dt;
      if (c.job && c.job.kind === JOB_BUILD) {
        const plot = plots[c.job.plot];
        if (plot.building) plot.building.progress = 1 - Math.max(0, c.workTimer) / c.workTotal;
      }
      if (c.workTimer <= 0) finishWork(c);
      return;
    }
    if (c.state === 'toStock') {
      if (moveToward(c, dt)) {
        if (c.carryType) state.resources[c.carryType] += c.carryAmount;
        c.carryType = null;
        c.carryAmount = 0;
        c.state = 'idle';
        recomputeScore();
      }
    }
  }

  function dawn() {
    state.day += 1;
    const pop = population();
    state.resources.food -= pop * FOOD_PER_COLONIST_PER_DAY;
    if (state.resources.food < 0) {
      state.resources.food = 0;
      for (const c of state.colonists) c.hungryDays += 1;
      addLog(`Day ${state.day}: the colony goes hungry.`);
      const starving = state.colonists.filter((c) => c.hungryDays >= HUNGER_LIMIT_DAYS);
      if (starving.length > 0) {
        // Half the starving settlers leave each hungry dawn (at least one): a colony
        // with no food collapses in a couple of days, but a small one can still recover.
        const leaving = Math.max(1, Math.ceil(starving.length / 2));
        const gone = starving.slice(0, leaving);
        for (const leaver of gone) {
          clearJob(leaver);
          state.colonists.splice(state.colonists.indexOf(leaver), 1);
        }
        addLog(gone.length === 1
          ? `${gone[0].name} leaves Emberfall, starving.`
          : `${gone.map((c) => c.name).join(', ')} leave Emberfall, starving.`);
      }
    } else {
      for (const c of state.colonists) c.hungryDays = 0;
    }
    if (state.colonists.length === 0) {
      state.gameOver = 'starved';
      recomputeScore();
      return;
    }
    // A new settler arrives on even days, when there is room and food to spare.
    if (state.day % 2 === 0 && population() < capacity() && state.resources.food >= SETTLER_FOOD_MIN) {
      const newcomer = spawnColonist();
      addLog(`A wanderer, ${newcomer.name}, joins Emberfall.`);
    }
    // A dawn event, most mornings.
    if (random() < 0.3) {
      const roll = random();
      if (roll < 0.25 && state.resources.food >= 8) {
        state.resources.food -= 8;
        state.resources.gold += 12;
        addLog('A trader buys 8 food for 12 gold.');
      } else if (roll < 0.45) {
        state.resources.food += 8;
        addLog('A bumper harvest: +8 food.');
      } else if (roll < 0.65) {
        const built = [];
        for (let i = 0; i < PLOTS; i += 1) {
          if (plots[i].building && plots[i].building.done && plots[i].building.kind !== 'house') built.push(i);
        }
        if (built.length > 0) {
          const hit = built[Math.floor(random() * built.length)];
          const kind = plots[hit].building.kind;
          plots[hit].building = null;
          plots[hit].rubble = true;
          addLog(`A storm tears down the ${BUILDINGS[kind].name}!`);
        } else {
          state.resources.wood += 6;
          addLog('A fallen tree yields +6 wood.');
        }
      } else if (roll < 0.8 && population() < capacity()) {
        const newcomer = spawnColonist();
        addLog(`A wanderer, ${newcomer.name}, joins Emberfall.`);
      } else if (roll < 0.9) {
        const worker = state.colonists[Math.floor(random() * state.colonists.length)];
        worker.restTimer = DAY_LENGTH;
        addLog(`Wolves harry the colony — ${worker.name} rests, shaken.`);
      } else {
        state.resources.gold += 5;
        addLog('A passing trader leaves 5 gold.');
      }
    }
    recomputeScore();
  }

  function step(dt) {
    if (state.gameOver) return;
    state.elapsed += dt;
    state.dayProgress += dt / DAY_LENGTH;
    if (state.dayProgress >= 1) {
      state.dayProgress -= 1;
      dawn();
      if (state.gameOver) return;
    }
    for (const c of state.colonists) stepColonist(c, dt);
  }

  function reset() {
    for (let index = 0; index < PLOTS; index += 1) {
      plots[index].building = null;
      plots[index].rubble = false;
      plots[index].terrain = plots[index].terrain === 'stockpile' || plots[index].terrain === 'pond'
        ? plots[index].terrain
        : 'meadow';
    }
    // The forest and rock scatter again, so a fresh run is never the same map.
    let forest = 0;
    while (forest < 16) {
      const index = Math.floor(random() * PLOTS);
      if (plots[index].terrain === 'meadow') { plots[index].terrain = 'forest'; forest += 1; }
    }
    let rock = 0;
    while (rock < 10) {
      const index = Math.floor(random() * PLOTS);
      if (plots[index].terrain === 'meadow') { plots[index].terrain = 'rock'; rock += 1; }
    }
    state.colonists.length = 0;
    state.nextColonist = 0;
    state.resources = { ...START_RESOURCES };
    state.day = 1;
    state.dayProgress = 0.25;
    state.elapsed = 0;
    state.score = 0;
    state.log = ['Five settlers found Emberfall at dawn.'];
    state.menuOpen = false;
    state.buildChoice = null;
    state.selected = -1;
    state.hovered = -1;
    state.gameOver = null;
    state.blight = false;
    for (let i = 0; i < START_COLONISTS; i += 1) spawnColonist();
    // The starting farm and house always land on clear meadow.
    for (const startPlot of [3 * MAP.cols + 6, 3 * MAP.cols + 9]) {
      plots[startPlot].terrain = 'meadow';
      plots[startPlot].rubble = false;
    }
    placeBuilding(3 * MAP.cols + 6, 'farm', true);
    placeBuilding(3 * MAP.cols + 9, 'house', true);
    const farmPlot = plots[3 * MAP.cols + 6];
    const housePlot = plots[3 * MAP.cols + 9];
    if (farmPlot.building) farmPlot.building.done = true;
    if (housePlot.building) housePlot.building.done = true;
    recomputeScore();
  }

  reset();
  return {
    state, step, reset, placeBuilding, canPlace, season, population, capacity,
    plotCenter, neighbours,
  };
}
