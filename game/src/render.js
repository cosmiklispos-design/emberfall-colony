// Drawing only: the colony's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Flat shapes and canvas text for the HUD, the sidebar and the panels. Text that
// holds a number is rebuilt only when the number changes, so a frame allocates nothing.
import {
  BUILDINGS, BUILD_ORDER, FIELD, FONT, HUD, MAP, PALETTE, SEASONS, SEASON_LENGTH, SIDEBAR,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export const BUTTONS = {
  build: { x: SIDEBAR.x + 16, y: 560, w: SIDEBAR.width - 32, h: 40 },
  speed: { x: SIDEBAR.x + 16, y: 608, w: SIDEBAR.width - 32, h: 40 },
  pause: { x: SIDEBAR.x + 16, y: 656, w: SIDEBAR.width - 32, h: 40 },
};
export const MENU = { x: 16, y: 560, w: 992, h: 136, cardW: 156, cardH: 112, gap: 10 };

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

function seasonOf(day) {
  return SEASONS[Math.floor((day - 1) / SEASON_LENGTH) % SEASONS.length];
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const woodLabel = cachedLabel('Wood ');
  const stoneLabel = cachedLabel('Stone ');
  const foodLabel = cachedLabel('Food ');
  const goldLabel = cachedLabel('Gold ');
  const dayLabel = cachedLabel('Day ');
  const popLabel = cachedLabel('Pop ');
  const scoreLabel = cachedLabel('Score ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left - view.x) / view.scale,
      y: (clientY - rect.top - view.y) / view.scale,
    };
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${weight || ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? `${weight} ` : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.fillText(value, x, y);
  }

  function wrapLines(value, maxWidth, size) {
    context.font = `${size}px ${FONT}`;
    const words = String(value).split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
      const next = line === '' ? word : `${line} ${word}`;
      if (context.measureText(next).width > maxWidth && line !== '') {
        lines.push(line);
        line = word;
      } else line = next;
    }
    if (line !== '') lines.push(line);
    return lines;
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function drawPlot(plot, index) {
    const px = MAP.x + (index % MAP.cols) * MAP.tile;
    const py = MAP.y + Math.floor(index / MAP.cols) * MAP.tile;
    const shade = plot.shade;
    if (plot.terrain === 'pond') {
      context.fillStyle = shade > 0.5 ? PALETTE.pond : PALETTE.pondDeep;
      context.fillRect(px, py, MAP.tile, MAP.tile);
      context.strokeStyle = 'rgba(255,255,255,0.25)';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(px + 12, py + 22);
      context.quadraticCurveTo(px + 32, py + 16, px + 52, py + 22);
      context.moveTo(px + 12, py + 42);
      context.quadraticCurveTo(px + 32, py + 36, px + 52, py + 42);
      context.stroke();
      return;
    }
    if (plot.terrain === 'stockpile') {
      context.fillStyle = PALETTE.path;
      context.fillRect(px, py, MAP.tile, MAP.tile);
      return;
    }
    context.fillStyle = shade > 0.5 ? PALETTE.meadowA : PALETTE.meadowB;
    context.fillRect(px, py, MAP.tile, MAP.tile);
    if (plot.terrain === 'forest') {
      context.fillStyle = PALETTE.forestFloor;
      context.fillRect(px, py, MAP.tile, MAP.tile);
      context.fillStyle = '#2a5c2a';
      context.beginPath();
      context.arc(px + 20, py + 26, 15, 0, Math.PI * 2);
      context.arc(px + 44, py + 22, 13, 0, Math.PI * 2);
      context.arc(px + 32, py + 44, 14, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.forest;
      context.beginPath();
      context.arc(px + 20, py + 22, 12, 0, Math.PI * 2);
      context.arc(px + 44, py + 18, 10, 0, Math.PI * 2);
      context.arc(px + 32, py + 40, 11, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#6b4a2a';
      context.fillRect(px + 18, py + 32, 4, 10);
      context.fillRect(px + 42, py + 28, 4, 10);
      context.fillRect(px + 30, py + 48, 4, 8);
    } else if (plot.terrain === 'rock') {
      context.fillStyle = PALETTE.rockFloor;
      context.fillRect(px, py, MAP.tile, MAP.tile);
      context.fillStyle = PALETTE.rock;
      context.beginPath();
      context.arc(px + 24, py + 34, 16, 0, Math.PI * 2);
      context.arc(px + 44, py + 40, 12, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#a9a9b2';
      context.beginPath();
      context.arc(px + 20, py + 28, 7, 0, Math.PI * 2);
      context.arc(px + 42, py + 34, 5, 0, Math.PI * 2);
      context.fill();
    }
    if (plot.rubble) {
      context.fillStyle = '#5a5a62';
      context.fillRect(px + 10, py + 38, 18, 12);
      context.fillRect(px + 32, py + 44, 20, 10);
      context.fillRect(px + 22, py + 26, 14, 10);
      context.fillStyle = '#3f3f46';
      context.fillRect(px + 12, py + 40, 14, 4);
    }
  }

  function drawBuilding(plot, index, elapsed) {
    const b = plot.building;
    if (!b) return;
    const px = MAP.x + (index % MAP.cols) * MAP.tile;
    const py = MAP.y + Math.floor(index / MAP.cols) * MAP.tile;
    if (!b.done) {
      context.strokeStyle = '#c9a35f';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(px + 10, py + 54);
      context.lineTo(px + 10, py + 18);
      context.moveTo(px + 54, py + 54);
      context.lineTo(px + 54, py + 18);
      context.moveTo(px + 10, py + 20);
      context.lineTo(px + 54, py + 20);
      context.moveTo(px + 10, py + 38);
      context.lineTo(px + 54, py + 38);
      context.stroke();
      context.fillStyle = '#20291f';
      context.fillRect(px + 8, py + 4, 48, 6);
      context.fillStyle = PALETTE.gold;
      context.fillRect(px + 8, py + 4, 48 * b.progress, 6);
      return;
    }
    if (b.kind === 'farm') {
      context.fillStyle = PALETTE.farmSoil;
      context.fillRect(px + 6, py + 10, 52, 44);
      context.fillStyle = PALETTE.farmCrop;
      for (let row = 0; row < 3; row += 1) {
        for (let col = 0; col < 4; col += 1) {
          context.fillRect(px + 12 + col * 12, py + 16 + row * 13, 6, 8);
        }
      }
    } else if (b.kind === 'mine') {
      context.fillStyle = PALETTE.mineStone;
      context.beginPath();
      context.moveTo(px + 6, py + 54);
      context.lineTo(px + 14, py + 18);
      context.lineTo(px + 50, py + 18);
      context.lineTo(px + 58, py + 54);
      context.closePath();
      context.fill();
      context.fillStyle = PALETTE.mineDark;
      context.fillRect(px + 24, py + 34, 16, 20);
      context.strokeStyle = '#c9a35f';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(px + 22, py + 34);
      context.lineTo(px + 42, py + 34);
      context.stroke();
    } else if (b.kind === 'lumber') {
      context.fillStyle = PALETTE.lumberWood;
      context.fillRect(px + 10, py + 22, 44, 30);
      context.fillStyle = '#a03d2d';
      context.beginPath();
      context.moveTo(px + 6, py + 24);
      context.lineTo(px + 32, py + 8);
      context.lineTo(px + 58, py + 24);
      context.closePath();
      context.fill();
      context.fillStyle = '#8a6a3e';
      for (let i = 0; i < 3; i += 1) context.fillRect(px + 12 + i * 4, py + 54, 12, 5);
    } else if (b.kind === 'house') {
      context.fillStyle = PALETTE.houseWall;
      context.fillRect(px + 12, py + 26, 40, 28);
      context.fillStyle = PALETTE.houseRoof;
      context.beginPath();
      context.moveTo(px + 8, py + 28);
      context.lineTo(px + 32, py + 10);
      context.lineTo(px + 56, py + 28);
      context.closePath();
      context.fill();
      context.fillStyle = '#5a3a22';
      context.fillRect(px + 28, py + 40, 9, 14);
      context.fillStyle = '#f2c94c';
      context.fillRect(px + 16, py + 32, 8, 8);
      const puff = (Math.sin(elapsed * 1.4 + index) + 1) / 2;
      context.fillStyle = `rgba(230, 230, 230, ${0.5 - puff * 0.3})`;
      context.beginPath();
      context.arc(px + 46, py + 12 - puff * 8, 3 + puff * 2, 0, Math.PI * 2);
      context.fill();
    } else if (b.kind === 'workshop') {
      context.fillStyle = PALETTE.workshopWall;
      context.fillRect(px + 10, py + 24, 44, 30);
      context.fillStyle = '#7a5a34';
      context.beginPath();
      context.moveTo(px + 6, py + 26);
      context.lineTo(px + 32, py + 10);
      context.lineTo(px + 58, py + 26);
      context.closePath();
      context.fill();
      context.fillStyle = '#3a3a42';
      context.fillRect(px + 24, py + 42, 16, 6);
      context.fillRect(px + 28, py + 36, 8, 8);
      context.fillStyle = '#f28c4a';
      context.fillRect(px + 14, py + 44, 6, 6);
    } else if (b.kind === 'well') {
      context.fillStyle = PALETTE.wellStone;
      context.beginPath();
      context.arc(px + 32, py + 38, 16, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#2f6a90';
      context.beginPath();
      context.arc(px + 32, py + 38, 10, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#6b4a2a';
      context.fillRect(px + 14, py + 14, 4, 26);
      context.fillRect(px + 46, py + 14, 4, 26);
      context.fillStyle = '#a03d2d';
      context.beginPath();
      context.moveTo(px + 10, py + 16);
      context.lineTo(px + 32, py + 4);
      context.lineTo(px + 54, py + 16);
      context.closePath();
      context.fill();
    }
  }

  function drawStockpile(state) {
    const cx = state.stockpileAt.x;
    const cy = state.stockpileAt.y;
    context.fillStyle = PALETTE.stockpile;
    context.fillRect(cx - 58, cy - 44, 116, 88);
    context.fillStyle = PALETTE.stockpileRoof;
    context.beginPath();
    context.moveTo(cx - 64, cy - 42);
    context.lineTo(cx, cy - 62);
    context.lineTo(cx + 64, cy - 42);
    context.closePath();
    context.fill();
    context.fillStyle = '#3a2a18';
    context.fillRect(cx - 12, cy + 8, 24, 36);
    context.fillStyle = '#f2c94c';
    context.fillRect(cx - 44, cy - 30, 14, 10);
    context.fillRect(cx + 30, cy - 28, 12, 9);
    context.fillStyle = '#8a6a3e';
    context.fillRect(cx - 52, cy + 26, 18, 12);
    context.fillRect(cx + 34, cy + 28, 18, 12);
    text('STOCKPILE', cx, cy - 68, 13, PALETTE.text, 'center', '700');
  }

  function drawColonist(c, selected) {
    const bob = Math.sin(c.bob) * (c.state === 'toWork' || c.state === 'toStock' ? 2 : 0.5);
    context.fillStyle = 'rgba(0,0,0,0.25)';
    context.beginPath();
    context.ellipse(c.x, c.y + 12, 9, 3.5, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = c.color;
    context.fillRect(c.x - 6, c.y - 6 + bob, 12, 14);
    context.fillStyle = '#e8c39a';
    context.beginPath();
    context.arc(c.x, c.y - 10 + bob, 6, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#3a2a18';
    context.beginPath();
    context.arc(c.x, c.y - 13 + bob, 6, Math.PI, Math.PI * 2);
    context.fill();
    if (c.carryType) {
      const carryColor = { wood: '#8a6a3e', stone: '#9a9aa2', food: '#8fce62', gold: '#f2c94c' }[c.carryType];
      context.fillStyle = carryColor;
      context.fillRect(c.x - 5, c.y - 24 + bob, 10, 7);
    }
    if (c.state === 'working') {
      const frac = 1 - Math.max(0, c.workTimer) / Math.max(0.001, c.workTotal);
      context.fillStyle = '#20291f';
      context.fillRect(c.x - 12, c.y - 30 + bob, 24, 4);
      context.fillStyle = PALETTE.good;
      context.fillRect(c.x - 12, c.y - 30 + bob, 24 * frac, 4);
    }
    if (c.restTimer > 0) {
      text('z z', c.x + 8, c.y - 18, 12, PALETTE.muted, 'left');
    }
    text(c.name, c.x, c.y - (c.state === 'working' ? 34 : 24) + bob, 11, selected ? PALETTE.gold : PALETTE.text, 'center', selected ? '700' : '400');
  }

  function drawHud(state) {
    context.fillStyle = PALETTE.hud;
    context.fillRect(0, 0, FIELD.width, HUD.height);
    context.fillStyle = PALETTE.hudLine;
    context.fillRect(0, HUD.height - 2, FIELD.width, 2);
    text('EMBERFALL COLONY', 16, 30, 24, PALETTE.text, 'left', '800');
    text('a frontier settlement', 16, 54, 13, PALETTE.muted, 'left');
    const chips = [
      { label: woodLabel, value: state.resources.wood, color: '#a9804e' },
      { label: stoneLabel, value: state.resources.stone, color: '#9a9aa2' },
      { label: foodLabel, value: state.resources.food, color: '#8fce62' },
      { label: goldLabel, value: state.resources.gold, color: '#f2c94c' },
    ];
    let x = 268;
    context.textBaseline = 'alphabetic';
    for (const chip of chips) {
      context.fillStyle = '#2a332a';
      roundRect(x, 14, 108, 42, 8);
      context.fill();
      context.fillStyle = chip.color;
      context.beginPath();
      context.arc(x + 18, 35, 7, 0, Math.PI * 2);
      context.fill();
      text(chip.label(chip.value), x + 30, 40, 17, PALETTE.text, 'left', '700');
      x += 116;
    }
    const season = seasonOf(state.day);
    text(`${dayLabel(state.day)} · ${season}`, 740, 30, 20, PALETTE.text, 'left', '700');
    // Sun track: a dot travels the day across the bar.
    context.fillStyle = '#31402f';
    context.fillRect(740, 42, 160, 5);
    context.fillStyle = PALETTE.gold;
    context.beginPath();
    context.arc(740 + 160 * state.dayProgress, 44.5, 6, 0, Math.PI * 2);
    context.fill();
    text(popLabel(`${state.colonists.length}/${state.capacity()}`), 920, 30, 20, PALETTE.text, 'left', '700');
    text('settlers', 920, 54, 13, PALETTE.muted, 'left');
    text(scoreLabel(state.score), 1060, 30, 20, PALETTE.gold, 'left', '700');
    text('score', 1060, 54, 13, PALETTE.muted, 'left');
    text(`${state.speed}×`, 1210, 30, 20, PALETTE.text, 'center', '700');
    text('speed', 1210, 54, 13, PALETTE.muted, 'center');
  }

  function drawSidebar(state) {
    context.fillStyle = '#1a211a';
    context.fillRect(SIDEBAR.x, HUD.height, SIDEBAR.width, FIELD.height - HUD.height);
    context.fillStyle = PALETTE.hudLine;
    context.fillRect(SIDEBAR.x, HUD.height, 2, FIELD.height - HUD.height);
    const x = SIDEBAR.x + 16;
    const w = SIDEBAR.width - 32;
    text('COLONY', x, HUD.height + 28, 15, PALETTE.muted, 'left', '700');
    // Selected plot.
    let title = 'No plot selected';
    let lines = ['Click a plot on the map', 'to see what is there.'];
    if (state.selected >= 0) {
      const plot = state.plots[state.selected];
      if (plot.terrain === 'stockpile') {
        title = 'Stockpile';
        lines = ['The heart of Emberfall.', 'Settlers bring everything', 'they gather back here.'];
      } else if (plot.terrain === 'pond') {
        title = 'Pond';
        lines = ['Cool water. Nothing', 'can be built here.'];
      } else if (plot.building) {
        const b = plot.building;
        title = BUILDINGS[b.kind].name;
        lines = b.done
          ? [BUILDINGS[b.kind].desc, b.workerId !== null ? `Worked by ${state.colonists.find((c) => c.id === b.workerId)?.name ?? '—'}.` : 'No settler working it.']
          : [`Under construction…`, `${Math.round(b.progress * 100)}% built.`];
      } else if (plot.rubble) {
        title = 'Rubble';
        lines = ['A ruined building.', 'Build here again —', 'clearing costs 5 wood.'];
      } else if (plot.terrain === 'forest') {
        title = 'Forest';
        lines = ['Old timber. A settler', 'will chop it for wood.'];
      } else if (plot.terrain === 'rock') {
        title = 'Rock';
        lines = ['Solid stone. Mine it,', 'or build a Mine here.'];
      } else {
        title = 'Open meadow';
        lines = ['Clear ground, ready', 'for a new building.'];
      }
    }
    text(title, x, HUD.height + 58, 18, PALETTE.text, 'left', '700');
    lines.forEach((line, i) => text(line, x, HUD.height + 82 + i * 18, 13, PALETTE.muted, 'left'));
    // Ledger.
    const logY = HUD.height + 168;
    text('LEDGER', x, logY, 15, PALETTE.muted, 'left', '700');
    let ly = logY + 22;
    for (const entry of state.log) {
      for (const line of wrapLines(entry, w, 13)) {
        if (ly > 520) break;
        text(line, x, ly, 13, PALETTE.text, 'left');
        ly += 17;
      }
    }
    // Buttons.
    const buttons = [
      { rect: BUTTONS.build, label: state.menuOpen ? 'Close build menu (B)' : 'Build menu (B)' },
      { rect: BUTTONS.speed, label: `Speed: ${state.speed}× (F)` },
      { rect: BUTTONS.pause, label: 'Pause (Space)' },
    ];
    for (const b of buttons) {
      context.fillStyle = '#2a332a';
      roundRect(b.rect.x, b.rect.y, b.rect.w, b.rect.h, 8);
      context.fill();
      context.strokeStyle = PALETTE.panelLine;
      context.lineWidth = 1;
      roundRect(b.rect.x, b.rect.y, b.rect.w, b.rect.h, 8);
      context.stroke();
      text(b.label, b.rect.x + b.rect.w / 2, b.rect.y + 26, 15, PALETTE.text, 'center', '600');
    }
  }

  function drawBuildMenu(state) {
    if (!state.menuOpen) return;
    context.fillStyle = 'rgba(16, 22, 16, 0.92)';
    roundRect(MENU.x, MENU.y, MENU.w, MENU.h, 10);
    context.fill();
    context.strokeStyle = PALETTE.panelLine;
    context.lineWidth = 1;
    roundRect(MENU.x, MENU.y, MENU.w, MENU.h, 10);
    context.stroke();
    text('BUILD  —  click a card, then click a meadow plot', MENU.x + 16, MENU.y + 26, 15, PALETTE.text, 'left', '700');
    BUILD_ORDER.forEach((kind, i) => {
      const def = BUILDINGS[kind];
      const cx = MENU.x + 16 + i * (MENU.cardW + MENU.gap);
      const cy = MENU.y + 36;
      const chosen = state.buildChoice === kind;
      context.fillStyle = chosen ? '#3a4a2a' : '#252b25';
      roundRect(cx, cy, MENU.cardW, MENU.cardH, 8);
      context.fill();
      context.strokeStyle = chosen ? PALETTE.gold : '#3a4a38';
      context.lineWidth = chosen ? 2 : 1;
      roundRect(cx, cy, MENU.cardW, MENU.cardH, 8);
      context.stroke();
      text(`${def.key}  ${def.name}`, cx + 10, cy + 24, 15, PALETTE.text, 'left', '700');
      const cost = Object.entries(def.cost).map(([r, n]) => `${n} ${r}`).join(' + ');
      text(cost, cx + 10, cy + 46, 13, PALETTE.gold, 'left');
      for (const line of wrapLines(def.desc, MENU.cardW - 20, 12)) {
        text(line, cx + 10, cy + 66 + wrapLines(def.desc, MENU.cardW - 20, 12).indexOf(line) * 15, 12, PALETTE.muted, 'left');
      }
    });
  }

  function drawGhost(state) {
    if (!state.menuOpen || !state.buildChoice || state.hovered < 0) return;
    const plot = state.plots[state.hovered];
    if (!plot) return;
    const px = MAP.x + (state.hovered % MAP.cols) * MAP.tile;
    const py = MAP.y + Math.floor(state.hovered / MAP.cols) * MAP.tile;
    const ok = state.canPlace ? state.canPlace(state.hovered, state.buildChoice) : true;
    context.fillStyle = ok ? PALETTE.buildGhost : PALETTE.buildBad;
    context.fillRect(px + 6, py + 6, MAP.tile - 12, MAP.tile - 12);
    context.strokeStyle = ok ? PALETTE.gold : PALETTE.danger;
    context.lineWidth = 2;
    context.strokeRect(px + 6, py + 6, MAP.tile - 12, MAP.tile - 12);
  }

  function drawPanel(title, lines, prompt) {
    const width = 640;
    const height = 150 + lines.length * 34 + 70;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = PALETTE.panelLine;
    context.lineWidth = 2;
    context.strokeRect(x, y, width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 46, PALETTE.text, 'center', '800');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 134 + i * 34, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 36, 22, PALETTE.gold, 'center', '600');
  }

  /** Paint one frame: the map, then the HUD, sidebar and build menu, then a panel for the screen. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    // Map ground.
    context.fillStyle = PALETTE.meadowB;
    context.fillRect(MAP.x, MAP.y, MAP.cols * MAP.tile, MAP.rows * MAP.tile);
    for (let i = 0; i < state.plots.length; i += 1) drawPlot(state.plots[i], i);
    // Plot grid lines.
    context.strokeStyle = 'rgba(0,0,0,0.12)';
    context.lineWidth = 1;
    for (let gx = 0; gx <= MAP.cols; gx += 1) {
      context.beginPath();
      context.moveTo(MAP.x + gx * MAP.tile, MAP.y);
      context.lineTo(MAP.x + gx * MAP.tile, MAP.y + MAP.rows * MAP.tile);
      context.stroke();
    }
    for (let gy = 0; gy <= MAP.rows; gy += 1) {
      context.beginPath();
      context.moveTo(MAP.x, MAP.y + gy * MAP.tile);
      context.lineTo(MAP.x + MAP.cols * MAP.tile, MAP.y + gy * MAP.tile);
      context.stroke();
    }
    for (let i = 0; i < state.plots.length; i += 1) drawBuilding(state.plots[i], i, state.elapsed);
    drawStockpile(state);
    // Season specks: autumn leaves, winter snow.
    const season = seasonOf(state.day);
    if (season === 'Autumn' || season === 'Winter') {
      context.fillStyle = season === 'Autumn' ? 'rgba(214, 138, 44, 0.7)' : 'rgba(255,255,255,0.8)';
      for (let i = 0; i < state.plots.length; i += 1) {
        const plot = state.plots[i];
        if (plot.terrain !== 'meadow') continue;
        const px = MAP.x + (i % MAP.cols) * MAP.tile;
        const py = MAP.y + Math.floor(i / MAP.cols) * MAP.tile;
        context.fillRect(px + 10 + plot.shade * 30, py + 14 + plot.shade * 20, 3, 3);
        context.fillRect(px + 34 + plot.shade * 16, py + 40 + plot.shade * 12, 3, 3);
      }
    }
    // Hover + selection outlines, and the build ghost.
    if (state.hovered >= 0 && state.hovered < state.plots.length) {
      const hx = MAP.x + (state.hovered % MAP.cols) * MAP.tile;
      const hy = MAP.y + Math.floor(state.hovered / MAP.cols) * MAP.tile;
      context.strokeStyle = 'rgba(255,255,255,0.5)';
      context.lineWidth = 2;
      context.strokeRect(hx + 1, hy + 1, MAP.tile - 2, MAP.tile - 2);
    }
    if (state.selected >= 0) {
      const sx = MAP.x + (state.selected % MAP.cols) * MAP.tile;
      const sy = MAP.y + Math.floor(state.selected / MAP.cols) * MAP.tile;
      context.strokeStyle = PALETTE.gold;
      context.lineWidth = 3;
      context.strokeRect(sx + 2, sy + 2, MAP.tile - 4, MAP.tile - 4);
    }
    drawGhost(state);
    for (const c of state.colonists) drawColonist(c, state.selected >= 0 && false);
    // Dusk darkens the map late in the day.
    if (state.dayProgress > 0.8) {
      context.fillStyle = `rgba(10, 16, 48, ${0.22 * ((state.dayProgress - 0.8) / 0.2)})`;
      context.fillRect(MAP.x, MAP.y, MAP.cols * MAP.tile, MAP.rows * MAP.tile);
    }
    drawHud(state);
    drawSidebar(state);
    drawBuildMenu(state);
    if (screen === SCREEN_TITLE) {
      drawPanel('EMBERFALL COLONY', ['Found a settlement on the ember frontier.', 'Build farms, mines and houses. Keep your settlers fed.', best > 0 ? `Best score ${best}` : ''], 'Press Space or click to found your colony');
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The colony waits for you.'], 'Press Space or P to resume');
    } else if (screen === SCREEN_OVER) {
      drawPanel('The last ember fades', [`Your colony stood for ${state.day} days.`, `Final score ${state.score}   ·   Best ${best}`], 'Press Space or click to try again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toLogical };
}
