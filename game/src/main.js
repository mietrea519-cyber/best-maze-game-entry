// Emberdeep — game orchestration: level setup, the run rules (timer, moves,
// lantern, keys, thorns, embers), scoring, screens, and screenshot staging.

import { TILE, VIEW_W, VIEW_H, UI, TUNING } from './config.js';
import { createRng } from './rng.js';
import { levelDef } from './levels.js';
import { generateMaze, placeFeatures, cellKey, cellAt, DIRS } from './maze-generator.js';
import { findClickPath, compassGuidance, doorOnEdge } from './pathfinding.js';
import { createPlayer, stepInto, updatePlayerGlide, placePlayer } from './player.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createParticles, burst, floatText, updateParticles } from './particles.js';
import { drawScene, lanternRadius } from './renderer.js';
import { drawSidebar, sidebarButtons } from './hud.js';
import { drawTitleScreen, drawCompleteScreen, drawGameOverScreen, drawPausedScreen, titleDepthChips } from './screens.js';
import { exploredFraction } from './minimap.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');
const baseSeed = Number(params.get('seed')) || (Date.now() % 100000000);

const state = {
  screen: 'title',
  time: 0,
  levelIndex: 0,
  def: null, maze: null, features: null,
  player: null,
  explored: new Set(), visited: new Set(),
  elapsed: 0, moves: 0, score: 0, scoreAtLevelStart: 0,
  keysHeld: 0, embersGot: 0, trapsSprung: 0,
  lantern: 100, started: false, warnedLantern: false,
  pathQueue: [], toasts: [], particles: createParticles(),
  compass: { cells: [], until: 0 }, compassReadyAt: 0,
  cam: { x: 0, y: 0 }, shake: 0, flashRed: 0,
  audio: createAudio(), completeStats: null,
  lastBumpAt: -9, lastLockedToastAt: -9, lastEmberAt: -9, emberCombo: 0,
  shotMode: Boolean(shotMode),
};

const input = createInput(canvas, {
  onDirectionKey() {
    state.audio.ensureStarted();
    state.pathQueue = []; // grabbing the keys overrides click-to-move
  },
  onCompass() { state.audio.ensureStarted(); useCompass(); },
  onConfirm() { state.audio.ensureStarted(); confirmScreen(); },
  onRestart() { state.audio.ensureStarted(); restartLevel(); },
  onMute() { state.audio.ensureStarted(); state.audio.toggleMute(); },
  onPause() {
    if (state.screen === 'playing') state.screen = 'paused';
    else if (state.screen === 'paused') state.screen = 'playing';
  },
  onPickLevel(index) {
    state.audio.ensureStarted();
    if (state.screen === 'title') startRun(index);
  },
  onClick(x, y) { state.audio.ensureStarted(); handleClick(x, y); },
});

// ---------------------------------------------------------------- levels

function startRun(levelIndex) {
  state.score = 0;
  startLevel(levelIndex);
}

function startLevel(levelIndex) {
  state.levelIndex = levelIndex;
  state.def = levelDef(levelIndex);
  const rng = createRng(baseSeed + levelIndex * 7919);
  state.maze = generateMaze(state.def.cols, state.def.rows, state.def.braid, rng);
  state.features = placeFeatures(state.maze, state.def, rng);
  state.player = createPlayer(state.features.start);
  state.explored = new Set();
  state.visited = new Set([cellKey(state.features.start.x, state.features.start.y)]);
  state.elapsed = 0;
  state.moves = 0;
  state.scoreAtLevelStart = state.score;
  state.keysHeld = 0;
  state.embersGot = 0;
  state.trapsSprung = 0;
  state.lantern = 100;
  state.started = false;
  state.warnedLantern = false;
  state.pathQueue = [];
  state.toasts = [];
  state.compass = { cells: [], until: 0 };
  state.compassReadyAt = 0;
  state.shake = 0;
  state.flashRed = 0;
  revealAround(state.player.cx, state.player.cy, lanternRadius(state));
  snapCamera();
  state.screen = 'playing';
}

function restartLevel() {
  if (state.screen !== 'playing' && state.screen !== 'paused' && state.screen !== 'gameover') return;
  state.score = state.scoreAtLevelStart;
  startLevel(state.levelIndex);
  pushToast(`Depth ${state.def.depth} — relit and ready`, UI.amber);
}

function confirmScreen() {
  if (state.screen === 'title') startRun(0);
  else if (state.screen === 'complete') startLevel(state.levelIndex + 1);
  else if (state.screen === 'gameover') restartLevel();
  else if (state.screen === 'paused') state.screen = 'playing';
}

function handleClick(x, y) {
  if (state.screen === 'title') {
    const chip = titleDepthChips().find((c) => x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h);
    startRun(chip ? chip.level : 0);
    state.audio.playClick();
    return;
  }
  if (state.screen === 'complete' || state.screen === 'gameover' || state.screen === 'paused') {
    confirmScreen();
    return;
  }
  if (state.screen !== 'playing') return;
  const btn = sidebarButtons(state).find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
  if (btn) {
    state.audio.playClick();
    if (btn.id === 'compass') useCompass();
    else if (btn.id === 'restart') restartLevel();
    else if (btn.id === 'mute') state.audio.toggleMute();
    return;
  }
  if (x >= VIEW_W) return;
  const cellX = Math.floor(x / TILE + state.cam.x);
  const cellY = Math.floor(y / TILE + state.cam.y);
  if (cellX < 0 || cellY < 0 || cellX >= state.maze.cols || cellY >= state.maze.rows) return;
  if (cellX === state.player.cx && cellY === state.player.cy) return;
  const path = findClickPath(state.maze, state.features,
    { x: state.player.cx, y: state.player.cy }, { x: cellX, y: cellY }, state.keysHeld);
  if (path && path.length) {
    state.pathQueue = path;
  } else {
    pushToast('No way through — a locked gate bars it', UI.danger);
    state.audio.playLocked();
  }
}

// ---------------------------------------------------------------- rules

function revealAround(cx, cy, radius) {
  const r = Math.ceil(radius);
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      if (x < 0 || y < 0 || x >= state.maze.cols || y >= state.maze.rows) continue;
      if (Math.hypot(x - cx, y - cy) <= radius) state.explored.add(cellKey(x, y));
    }
  }
}

function pushToast(text, color = UI.ink) {
  state.toasts.push({ text, color, t: state.shotMode ? 1.2 : 0, max: 2.7 });
  if (state.toasts.length > 3) state.toasts.shift();
}

/** Try to walk one cell. Returns true when the step began. */
function tryStep(dirName) {
  const p = state.player;
  const dir = DIRS.find((d) => d.name === dirName);
  const nx = p.cx + dir.dx, ny = p.cy + dir.dy;
  if (cellAt(state.maze, p.cx, p.cy).walls[dirName]) {
    bump(false);
    return false;
  }
  const door = doorOnEdge(state.features, p.cx, p.cy, dirName);
  if (door) {
    if (state.keysHeld <= 0) {
      bump(true);
      return false;
    }
    state.keysHeld--;
    door.opened = true;
    door.openAnim = 0;
    state.audio.playDoor();
    pushToast('Brass key turns — the gate grinds open', UI.gold);
    burst(state.particles, (p.cx + nx) / 2 + 0.5, (p.cy + ny) / 2 + 0.5, UI.gold, 22, 2);
  }
  state.started = true;
  stepInto(p, nx, ny, dirName);
  return true;
}

function bump(locked) {
  state.pathQueue = [];
  if (state.time - state.lastBumpAt < 0.32) return;
  state.lastBumpAt = state.time;
  state.shake = Math.max(state.shake, locked ? 0.35 : 0.18);
  if (locked) {
    state.audio.playLocked();
    if (state.time - state.lastLockedToastAt > 2.4) {
      state.lastLockedToastAt = state.time;
      pushToast('Locked gate — find a brass key', UI.gold);
    }
  } else {
    state.audio.playBump();
  }
}

function handleArrive() {
  const p = state.player;
  state.moves++;
  state.visited.add(cellKey(p.cx, p.cy));
  revealAround(p.cx, p.cy, Math.max(3.4, lanternRadius(state)));
  state.audio.playStep();
  const f = state.features;

  for (const ember of f.embers) {
    if (!ember.taken && ember.x === p.cx && ember.y === p.cy) {
      ember.taken = true;
      state.embersGot++;
      state.score += TUNING.emberScore;
      state.emberCombo = state.time - state.lastEmberAt < 3 ? state.emberCombo + 1 : 0;
      state.lastEmberAt = state.time;
      state.audio.playEmber(state.emberCombo);
      burst(state.particles, p.cx + 0.5, p.cy + 0.5, '#ff8c3b', 20, 2.6);
      floatText(state.particles, p.cx + 0.5, p.cy + 0.1, `+${TUNING.emberScore}`, UI.gold);
    }
  }
  for (const key of f.keys) {
    if (!key.taken && key.x === p.cx && key.y === p.cy) {
      key.taken = true;
      state.keysHeld++;
      state.audio.playKey();
      pushToast('Brass key! A locked gate will open', UI.gold);
      burst(state.particles, p.cx + 0.5, p.cy + 0.5, UI.gold, 18, 2.2);
    }
  }
  for (const oil of f.oils) {
    if (!oil.taken && oil.x === p.cx && oil.y === p.cy) {
      oil.taken = true;
      state.lantern = Math.min(100, state.lantern + TUNING.lanternOilRefill);
      state.audio.playOil();
      pushToast('Lantern oil — the light steadies', '#9adcff');
      floatText(state.particles, p.cx + 0.5, p.cy + 0.1, `+${TUNING.lanternOilRefill}% oil`, '#9adcff');
      burst(state.particles, p.cx + 0.5, p.cy + 0.5, '#6ec6ff', 16, 2);
    }
  }
  for (const trap of f.traps) {
    if (!trap.sprung && trap.x === p.cx && trap.y === p.cy) {
      trap.sprung = true;
      state.trapsSprung++;
      state.elapsed += TUNING.trapTimePenalty;
      state.flashRed = 1;
      state.shake = Math.max(state.shake, 0.7);
      state.audio.playTrap();
      pushToast(`Thorns! +${TUNING.trapTimePenalty}s on the clock`, UI.danger);
      floatText(state.particles, p.cx + 0.5, p.cy + 0.1, `+${TUNING.trapTimePenalty}s`, UI.danger);
      burst(state.particles, p.cx + 0.5, p.cy + 0.5, '#ff5d5d', 18, 2.6);
    }
  }
  if (p.cx === f.exit.x && p.cy === f.exit.y) completeLevel();
}

function completeLevel() {
  const f = state.features;
  const allEmbers = state.embersGot === f.embers.length;
  const bonus = Math.max(150, Math.round(state.def.par * 12 - state.elapsed * 8 - state.moves * 1.5))
    + (allEmbers ? TUNING.allEmbersBonus : 0);
  state.score += bonus;
  const stars = 1
    + (state.elapsed <= state.def.par ? 1 : 0)
    + (state.embersGot >= Math.ceil(f.embers.length * 0.8) ? 1 : 0);
  state.completeStats = {
    time: state.elapsed, par: state.def.par, moves: state.moves,
    embersGot: state.embersGot, embersTotal: f.embers.length,
    traps: state.trapsSprung, exploredPct: exploredFraction(state),
    levelScore: state.score - state.scoreAtLevelStart,
    totalScore: state.score, stars,
  };
  state.screen = 'complete';
  state.pathQueue = [];
  state.audio.playWin();
  for (let i = 0; i < 3; i++) {
    burst(state.particles, f.exit.x + 0.5, f.exit.y + 0.3,
      [UI.exit, UI.gold, UI.amber][i], 30, 3.4);
  }
}

function gameOver() {
  state.screen = 'gameover';
  state.pathQueue = [];
  state.audio.playLose();
}

function useCompass() {
  if (state.screen !== 'playing' || state.time < state.compassReadyAt) return;
  const guidance = compassGuidance(state.maze, state.features,
    { x: state.player.cx, y: state.player.cy }, state.keysHeld);
  if (!guidance || !guidance.path.length) return;
  state.score = Math.max(0, state.score - TUNING.compassCost);
  state.compass = {
    cells: guidance.path.slice(0, TUNING.compassPathCells),
    until: state.time + 2.6,
  };
  state.compassReadyAt = state.time + TUNING.compassCooldownSec;
  state.audio.playCompass();
  pushToast(guidance.target === 'exit'
    ? 'The compass trail leads to the EXIT'
    : 'The compass trail leads to a brass key', UI.exit);
}

// ---------------------------------------------------------------- camera

function cameraTarget() {
  const viewCellsX = VIEW_W / TILE;
  const viewCellsY = VIEW_H / TILE;
  const clampAxis = (centre, cells, view) => {
    if (cells <= view) return (cells - view) / 2;
    return Math.max(0, Math.min(cells - view, centre - view / 2));
  };
  return {
    x: clampAxis(state.player.px + 0.5, state.maze.cols, viewCellsX),
    y: clampAxis(state.player.py + 0.5, state.maze.rows, viewCellsY),
  };
}

function snapCamera() {
  state.cam = cameraTarget();
}

// ---------------------------------------------------------------- update

function update(dt) {
  state.time += dt;
  updateParticles(state.particles, dt);
  state.shake = Math.max(0, state.shake - dt * 2.4);
  state.flashRed = Math.max(0, state.flashRed - dt * 2.2);
  if (!state.shotMode) for (const toast of state.toasts) toast.t += dt;
  state.toasts = state.toasts.filter((t) => t.t < t.max);
  for (const door of state.features.doors) {
    if (door.opened && (door.openAnim ?? 1) < 1) {
      door.openAnim = Math.min(1, door.openAnim + dt * 2.0);
    }
  }
  if (state.screen !== 'playing') return;

  if (state.started && !state.shotMode) {
    state.elapsed += dt;
    state.lantern -= TUNING.lanternDrainPerSec * dt;
    if (state.lantern < 25 && !state.warnedLantern) {
      state.warnedLantern = true;
      pushToast('The lantern gutters — find oil!', UI.danger);
    }
    if (state.lantern <= 0) {
      state.lantern = 0;
      gameOver();
      return;
    }
  }

  const p = state.player;
  if (!p.moving) {
    if (state.pathQueue.length) {
      const next = state.pathQueue[0];
      const dir = DIRS.find((d) => p.cx + d.dx === next.x && p.cy + d.dy === next.y);
      if (dir && tryStep(dir.name)) state.pathQueue.shift();
      else state.pathQueue = [];
    } else {
      const held = input.heldDirection();
      if (held) tryStep(held);
    }
  }
  if (updatePlayerGlide(p, dt)) handleArrive();

  const target = cameraTarget();
  const ease = Math.min(1, dt * 6);
  state.cam.x += (target.x - state.cam.x) * ease;
  state.cam.y += (target.y - state.cam.y) * ease;
}

function render() {
  drawScene(ctx, state);
  drawSidebar(ctx, state);
  if (state.screen === 'title') drawTitleScreen(ctx, state);
  else if (state.screen === 'complete') drawCompleteScreen(ctx, state);
  else if (state.screen === 'gameover') drawGameOverScreen(ctx, state);
  else if (state.screen === 'paused') drawPausedScreen(ctx, state);
}

let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  update(dt);
  render();
  requestAnimationFrame(frame);
}

// ------------------------------------------------------- screenshot staging
// ?shot=cover|title|level|complete&seed=N places the game in a real,
// reachable mid-run state so screenshots show the game as it truly plays.

function stageWalkAlongSolution(fraction, { revealRadius = 2.6 } = {}) {
  const solution = state.features.solution;
  const upto = Math.max(0, Math.min(solution.length - 1, Math.floor(solution.length * fraction)));
  const route = [state.features.start, ...solution.slice(0, upto + 1)];
  for (const cell of route) {
    state.visited.add(cellKey(cell.x, cell.y));
    revealAround(cell.x, cell.y, revealRadius);
  }
  const here = route[route.length - 1];
  placePlayer(state.player, here.x, here.y);
  state.player.facing = 'e';
  // Doors on the walked route count as opened; their keys as spent.
  let opened = 0;
  for (let i = 0; i + 1 < route.length; i++) {
    const dir = DIRS.find((d) => route[i].x + d.dx === route[i + 1].x && route[i].y + d.dy === route[i + 1].y);
    const door = doorOnEdge(state.features, route[i].x, route[i].y, dir.name);
    if (door) { door.opened = true; door.openAnim = 1; opened++; }
  }
  state.features.keys.slice(0, opened).forEach((k) => { k.taken = true; });
  return { here, route, opened };
}

function stageEmbersTaken(count) {
  let taken = 0;
  for (const ember of state.features.embers) {
    if (taken >= count) break;
    if (state.explored.has(cellKey(ember.x, ember.y))) {
      ember.taken = true;
      taken++;
    }
  }
  state.embersGot = taken;
  return taken;
}

function applyShotMode() {
  if (shotMode === 'title') {
    startLevel(0);
    state.screen = 'title';
    // Title backdrop: the whole first maze, dimly remembered.
    for (const cell of state.maze.cells) state.explored.add(cellKey(cell.x, cell.y));
    placePlayer(state.player, state.features.solution[Math.floor(state.features.solution.length / 2)].x,
      state.features.solution[Math.floor(state.features.solution.length / 2)].y);
    snapCamera();
    return;
  }
  if (shotMode === 'cover') {
    state.score = 1250;
    startLevel(2); // Depth 3 · Violet Gloom
    const solution = state.features.solution;
    stageWalkAlongSolution((solution.length - 6) / solution.length);
    stageEmbersTaken(6);
    state.score = 1250 + state.embersGot * TUNING.emberScore;
    state.keysHeld = 1;
    state.elapsed = 74.6;
    state.moves = solution.length + 21;
    state.lantern = 76;
    state.started = true;
    snapCamera();
    pushToast('The EXIT beacon is close', UI.exit);
    return;
  }
  if (shotMode === 'level') {
    state.score = 3400;
    startLevel(4); // Depth 5 · Abyssal Blue
    stageWalkAlongSolution(0.46);
    stageEmbersTaken(5);
    state.score = 3400 + state.embersGot * TUNING.emberScore;
    state.keysHeld = 1;
    state.elapsed = 98.4;
    state.moves = 117;
    state.lantern = 57;
    state.started = true;
    snapCamera();
    const guidance = compassGuidance(state.maze, state.features,
      { x: state.player.cx, y: state.player.cy }, state.keysHeld);
    if (guidance) {
      state.compass = { cells: guidance.path.slice(0, TUNING.compassPathCells), until: 1e9 };
    }
    pushToast('Compass trail lit — follow the light', UI.exit);
    return;
  }
  if (shotMode === 'complete') {
    state.score = 2900;
    startLevel(1); // Depth 2 · Emberdeep
    stageWalkAlongSolution(0.999);
    stageEmbersTaken(7);
    state.score = 2900 + state.embersGot * TUNING.emberScore;
    state.elapsed = 71.2;
    state.moves = 94;
    state.lantern = 63;
    state.started = true;
    placePlayer(state.player, state.features.exit.x, state.features.exit.y);
    snapCamera();
    completeLevel();
  }
}

if (shotMode) applyShotMode();
else {
  startLevel(0);
  state.screen = 'title';
  for (const cell of state.maze.cells) state.explored.add(cellKey(cell.x, cell.y));
  snapCamera();
}
requestAnimationFrame(frame);
