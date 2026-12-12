// Emberdeep — drawing the maze: stone floors, raised walls, the glowing
// exit portal, brass doors, embers, thorns, the lantern-bearer, and the
// darkness the lantern pushes back. Explored cells stay dimly remembered;
// unexplored cells are near black, so the map visibly fills as you go.

import { TILE, VIEW_W, VIEW_H, UI, FONT_UI, TUNING } from './config.js';
import { cellKey, cellAt } from './maze-generator.js';
import { cellHash } from './rng.js';
import { drawParticles } from './particles.js';
import { roundRect } from './minimap.js';

const WALL_THICK = 14;

export function lanternRadius(state) {
  const t = Math.max(0, Math.min(1, state.lantern / 100));
  const flicker = Math.sin(state.time * 9.3) * 0.05 + Math.sin(state.time * 23.7) * 0.03;
  return TUNING.lanternRadiusMin + (TUNING.lanternRadiusMax - TUNING.lanternRadiusMin) * t + flicker;
}

export function drawScene(ctx, state) {
  const { def } = state;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, VIEW_W, VIEW_H);
  ctx.clip();

  const grad = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, 80, VIEW_W / 2, VIEW_H / 2, 720);
  grad.addColorStop(0, '#101a20');
  grad.addColorStop(1, '#05090d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 14 : 0;
  const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 14 : 0;
  ctx.translate(shakeX, shakeY);

  drawFloor(ctx, state);
  drawFeatures(ctx, state);
  drawExitPortal(ctx, state);
  drawWalls(ctx, state);
  drawDoors(ctx, state);
  drawPathDots(ctx, state);
  drawCompassChevrons(ctx, state);
  drawPlayer(ctx, state);
  drawDarkness(ctx, state);
  drawExitBeacon(ctx, state);
  drawLanternGlow(ctx, state);

  ctx.save();
  ctx.translate(-state.cam.x * TILE, -state.cam.y * TILE);
  drawParticles(ctx, state.particles, TILE);
  ctx.restore();

  if (state.flashRed > 0) {
    ctx.fillStyle = `rgba(200,30,30,${(state.flashRed * 0.28).toFixed(3)})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  if (state.screen === 'playing' && state.lantern < 25 && state.started) {
    const pulse = 0.10 + 0.07 * Math.sin(state.time * 5);
    const v = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, 260, VIEW_W / 2, VIEW_H / 2, 640);
    v.addColorStop(0, 'rgba(160,20,20,0)');
    v.addColorStop(1, `rgba(160,20,20,${pulse.toFixed(3)})`);
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  ctx.restore();

  drawToasts(ctx, state);
}

/** Screen-space pixel position of a cell centre. */
function centre(state, cx, cy) {
  return { x: (cx + 0.5 - state.cam.x) * TILE, y: (cy + 0.5 - state.cam.y) * TILE };
}

function visibleRange(state) {
  return {
    x0: Math.max(0, Math.floor(state.cam.x) - 1),
    y0: Math.max(0, Math.floor(state.cam.y) - 1),
    x1: Math.min(state.maze.cols - 1, Math.ceil(state.cam.x + VIEW_W / TILE) + 1),
    y1: Math.min(state.maze.rows - 1, Math.ceil(state.cam.y + VIEW_H / TILE) + 1),
  };
}

function drawFloor(ctx, state) {
  const { def, maze } = state;
  const r = visibleRange(state);
  for (let y = r.y0; y <= r.y1; y++) {
    for (let x = r.x0; x <= r.x1; x++) {
      const px = (x - state.cam.x) * TILE;
      const py = (y - state.cam.y) * TILE;
      ctx.fillStyle = (x + y) % 2 === 0 ? def.floorA : def.floorB;
      ctx.fillRect(px, py, TILE + 1, TILE + 1);
      // Stone speckle and the odd crack, stable per cell.
      const h = cellHash(x, y, state.levelIndex);
      ctx.fillStyle = 'rgba(255,255,255,0.045)';
      ctx.fillRect(px + 6 + h * 30, py + 8 + ((h * 7) % 1) * 30, 3, 3);
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.fillRect(px + 10 + ((h * 13) % 1) * 28, py + 26 + ((h * 3) % 1) * 14, 4, 2);
      if (h > 0.82) {
        ctx.strokeStyle = 'rgba(0,0,0,0.28)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px + 8, py + TILE - 10);
        ctx.lineTo(px + TILE * 0.5, py + TILE * 0.55);
        ctx.lineTo(px + TILE - 12, py + TILE * 0.62);
        ctx.stroke();
      }
      // Warm tint where your boots have already been: wrong turns stay visible.
      if (state.visited.has(cellKey(x, y))) {
        ctx.fillStyle = 'rgba(255,179,71,0.16)';
        ctx.fillRect(px, py, TILE + 1, TILE + 1);
      }
    }
  }
  // Start rune.
  const s = centre(state, state.features.start.x, state.features.start.y);
  ctx.strokeStyle = 'rgba(236,229,211,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(s.x, s.y, TILE * 0.3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(236,229,211,0.4)';
  ctx.font = `700 10px ${FONT_UI}`;
  ctx.textAlign = 'center';
  ctx.fillText('START', s.x, s.y + TILE * 0.52);
  void maze;
}

function drawWalls(ctx, state) {
  const { def, maze } = state;
  const r = visibleRange(state);
  const bars = [];
  for (let y = r.y0; y <= r.y1; y++) {
    for (let x = r.x0; x <= r.x1; x++) {
      const cell = cellAt(maze, x, y);
      const px = (x - state.cam.x) * TILE;
      const py = (y - state.cam.y) * TILE;
      if (cell.walls.n) bars.push({ x: px - WALL_THICK / 2, y: py - WALL_THICK / 2, w: TILE + WALL_THICK, h: WALL_THICK, seed: cellHash(x, y, 11) });
      if (cell.walls.w) bars.push({ x: px - WALL_THICK / 2, y: py - WALL_THICK / 2, w: WALL_THICK, h: TILE + WALL_THICK, seed: cellHash(x, y, 17) });
      if (x === maze.cols - 1 && cell.walls.e) bars.push({ x: px + TILE - WALL_THICK / 2, y: py - WALL_THICK / 2, w: WALL_THICK, h: TILE + WALL_THICK, seed: cellHash(x, y, 23) });
      if (y === maze.rows - 1 && cell.walls.s) bars.push({ x: px - WALL_THICK / 2, y: py + TILE - WALL_THICK / 2, w: TILE + WALL_THICK, h: WALL_THICK, seed: cellHash(x, y, 29) });
    }
  }
  // Drop shadows first, then the raised stone tops with a lit edge.
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  for (const b of bars) { roundRect(ctx, b.x + 3, b.y + 6, b.w, b.h, 5); ctx.fill(); }
  for (const b of bars) {
    ctx.fillStyle = def.wallSide;
    roundRect(ctx, b.x, b.y + 3, b.w, b.h, 5); ctx.fill();
    ctx.fillStyle = def.wallTop;
    roundRect(ctx, b.x, b.y, b.w, b.h - 3, 5); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    if (b.w > b.h) ctx.fillRect(b.x + 4 + b.seed * (b.w - 20), b.y + 2, 12, 2);
    else ctx.fillRect(b.x + 2, b.y + 4 + b.seed * (b.h - 20), 2, 12);
    ctx.strokeStyle = def.wallEdge;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 1;
    roundRect(ctx, b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 4, 5); ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

function drawFeatures(ctx, state) {
  const { features, time } = state;
  for (const trap of features.traps) drawThornTrap(ctx, state, trap);
  for (const oil of features.oils) if (!oil.taken) drawOilFlask(ctx, state, oil);
  for (const ember of features.embers) if (!ember.taken) drawEmber(ctx, state, ember);
  for (const key of features.keys) if (!key.taken) drawBrassKey(ctx, state, key);
  void time;
}

function glowDot(ctx, x, y, radius, rgbaPrefix, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, `${rgbaPrefix}${alpha})`);
  g.addColorStop(1, `${rgbaPrefix}0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function drawEmber(ctx, state, ember) {
  const c = centre(state, ember.x, ember.y);
  const bob = Math.sin(state.time * 3 + ember.x * 1.7 + ember.y) * 3;
  glowDot(ctx, c.x, c.y + bob, 30, 'rgba(255,140,59,', 0.5);
  const flame = 1 + Math.sin(state.time * 11 + ember.x * 3) * 0.16;
  ctx.fillStyle = '#ff8c3b';
  ctx.beginPath();
  ctx.ellipse(c.x, c.y + bob, 7 * flame, 10 * flame, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.ellipse(c.x, c.y + bob + 2, 3.6, 5.6 * flame, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath();
  ctx.arc(c.x, c.y + bob + 4, 1.8, 0, Math.PI * 2);
  ctx.fill();
}

function drawBrassKey(ctx, state, key) {
  const c = centre(state, key.x, key.y);
  const bob = Math.sin(state.time * 2.6 + key.x) * 3;
  glowDot(ctx, c.x, c.y + bob, 34, 'rgba(255,209,102,', 0.45);
  ctx.save();
  ctx.translate(c.x, c.y + bob);
  ctx.rotate(-0.6 + Math.sin(state.time * 2) * 0.08);
  ctx.strokeStyle = UI.gold;
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(-9, 0, 7, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-3, 0); ctx.lineTo(16, 0); ctx.stroke();
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(10, 0); ctx.lineTo(10, 7);
  ctx.moveTo(16, 0); ctx.lineTo(16, 9);
  ctx.stroke();
  ctx.restore();
}

function drawOilFlask(ctx, state, oil) {
  const c = centre(state, oil.x, oil.y);
  const bob = Math.sin(state.time * 2.2 + oil.y * 2) * 2;
  glowDot(ctx, c.x, c.y + bob, 28, 'rgba(110,198,255,', 0.4);
  ctx.save();
  ctx.translate(c.x, c.y + bob);
  ctx.fillStyle = '#7a4a21';
  ctx.fillRect(-3, -14, 6, 6);                       // cork
  ctx.fillStyle = 'rgba(150,220,235,0.85)';
  roundRect(ctx, -9, -9, 18, 22, 6); ctx.fill();     // glass
  ctx.fillStyle = '#ffb347';
  roundRect(ctx, -7, -1, 14, 12, 4); ctx.fill();     // oil
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillRect(-6, -6, 3, 14);                      // shine
  ctx.restore();
}

function drawThornTrap(ctx, state, trap) {
  const c = centre(state, trap.x, trap.y);
  ctx.save();
  ctx.translate(c.x, c.y);
  const base = trap.sprung ? 'rgba(120,120,115,0.5)' : '#1d2b1a';
  ctx.fillStyle = trap.sprung ? 'rgba(90,90,85,0.25)' : 'rgba(20,36,18,0.55)';
  ctx.beginPath();
  ctx.ellipse(0, 4, TILE * 0.42, TILE * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 7; i++) {
    const h = cellHash(trap.x * 7 + i, trap.y * 3 + i, 41);
    const bx = -16 + h * 32;
    const lean = (h - 0.5) * 16;
    const height = trap.sprung ? 8 + h * 6 : 17 + h * 13;
    ctx.strokeStyle = base;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(bx, 12);
    ctx.quadraticCurveTo(bx + lean * 0.4, 12 - height * 0.6, bx + lean, 12 - height);
    ctx.stroke();
    if (!trap.sprung) {
      ctx.fillStyle = '#ff5d5d';
      ctx.beginPath();
      ctx.arc(bx + lean, 12 - height, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawDoors(ctx, state) {
  for (const door of state.features.doors) {
    const open = door.openAnim ?? (door.opened ? 1 : 0);
    if (open >= 1) continue;
    const px = (door.x - state.cam.x) * TILE;
    const py = (door.y - state.cam.y) * TILE;
    ctx.save();
    if (door.side === 'e') ctx.translate(px + TILE, py + TILE / 2);
    else { ctx.translate(px + TILE / 2, py + TILE); ctx.rotate(Math.PI / 2); }
    // Brass gate across the passage; bars retract as it opens.
    const span = TILE * 0.92;
    const lift = open * span * 0.86;
    glowDot(ctx, 0, 0, 40, 'rgba(255,209,102,', 0.20 * (1 - open));
    ctx.fillStyle = '#5c431a';
    ctx.fillRect(-7, -span / 2 - 3, 14, span + 6);
    ctx.fillStyle = '#8a6a2a';
    const bars = 5;
    for (let i = 0; i < bars; i++) {
      const by = -span / 2 + (i * span) / (bars - 1);
      ctx.fillRect(-4.5, by - 2.2 + lift * (i % 2 ? 0.4 : 1), 9, 4.4);
    }
    ctx.fillStyle = UI.gold;
    ctx.beginPath(); ctx.arc(0, 0, 8.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4a340e';
    ctx.beginPath(); ctx.arc(0, -2, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(-1.6, -1, 3.2, 6);
    ctx.restore();
  }
}

function drawExitPortal(ctx, state) {
  const { exit } = state.features;
  const c = centre(state, exit.x, exit.y);
  const pulse = 0.8 + 0.2 * Math.sin(state.time * 3.2);
  // Light spill on the floor.
  glowDot(ctx, c.x, c.y + 8, TILE * 1.5, 'rgba(78,240,208,', 0.34 * pulse);
  ctx.save();
  ctx.translate(c.x, c.y);
  // Stone arch.
  ctx.fillStyle = state.def.wallSide;
  roundRect(ctx, -19, -22, 9, 44, 3); ctx.fill();
  roundRect(ctx, 10, -22, 9, 44, 3); ctx.fill();
  ctx.fillStyle = state.def.wallTop;
  roundRect(ctx, -21, -28, 42, 11, 4); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(-19, -26, 38, 2);
  // Swirling doorway.
  const doorGrad = ctx.createLinearGradient(0, -18, 0, 22);
  doorGrad.addColorStop(0, '#b8fff0');
  doorGrad.addColorStop(0.45, UI.exit);
  doorGrad.addColorStop(1, '#0e7a68');
  ctx.fillStyle = doorGrad;
  ctx.beginPath();
  ctx.moveTo(-10, 22);
  ctx.lineTo(-10, -8);
  ctx.quadraticCurveTo(0, -20, 10, -8);
  ctx.lineTo(10, 22);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const yy = -10 + i * 11 + Math.sin(state.time * 4 + i * 2) * 2.4;
    ctx.globalAlpha = 0.55 - i * 0.13;
    ctx.beginPath();
    ctx.moveTo(-7, yy);
    ctx.quadraticCurveTo(0, yy - 5, 7, yy);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // Keystone gem.
  ctx.fillStyle = UI.exit;
  ctx.save();
  ctx.translate(0, -23);
  ctx.rotate(Math.PI / 4);
  ctx.fillRect(-4, -4, 8, 8);
  ctx.restore();
  ctx.restore();
  // Label so the way out reads at a glance, even shrunk.
  ctx.font = `800 13px ${FONT_UI}`;
  ctx.textAlign = 'center';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(4,20,17,0.85)';
  ctx.strokeText('EXIT', c.x, c.y - TILE * 0.78);
  ctx.fillStyle = '#a9ffe9';
  ctx.fillText('EXIT', c.x, c.y - TILE * 0.78);
}

function drawExitBeacon(ctx, state) {
  const { exit } = state.features;
  const c = centre(state, exit.x, exit.y);
  if (c.x < -80 || c.x > VIEW_W + 80 || c.y < -80 || c.y > VIEW_H + 80) return;
  // A column of light that pierces the dark: the exit stays findable.
  const beam = ctx.createLinearGradient(0, c.y - 190, 0, c.y);
  beam.addColorStop(0, 'rgba(78,240,208,0)');
  beam.addColorStop(1, 'rgba(78,240,208,0.30)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(c.x - 4, c.y - 190);
  ctx.lineTo(c.x + 4, c.y - 190);
  ctx.lineTo(c.x + 15, c.y);
  ctx.lineTo(c.x - 15, c.y);
  ctx.closePath();
  ctx.fill();
  glowDot(ctx, c.x, c.y - 14, 58, 'rgba(78,240,208,', 0.30);
  ctx.font = `800 13px ${FONT_UI}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(169,255,233,0.95)';
  ctx.fillText('EXIT', c.x, c.y - TILE * 0.78);
}

function drawPlayer(ctx, state) {
  const p = state.player;
  const c = centre(state, p.px, p.py);
  const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * 3.2 : Math.sin(p.idlePhase * 2.2) * 1.1;
  const flip = p.facing === 'w' ? -1 : 1;
  ctx.save();
  ctx.translate(c.x, c.y);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(0, 17, 13, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(0, -bob);
  ctx.scale(1.14, 1.14);
  // Cloak.
  const cloak = ctx.createLinearGradient(0, -18, 0, 18);
  cloak.addColorStop(0, '#3d5a73');
  cloak.addColorStop(1, '#22364a');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(0, -19);
  ctx.quadraticCurveTo(13, -14, 12, 4);
  ctx.quadraticCurveTo(11, 15, 7, 18);
  ctx.lineTo(-7, 18);
  ctx.quadraticCurveTo(-11, 15, -12, 4);
  ctx.quadraticCurveTo(-13, -14, 0, -19);
  ctx.fill();
  // Scarf in the biome accent.
  ctx.fillStyle = state.def.accent;
  ctx.beginPath();
  ctx.ellipse(0, -6, 8.5, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(flip * 5 - 2, -5, 4.5, 10);
  // Hood and face.
  ctx.fillStyle = '#2c4359';
  ctx.beginPath(); ctx.arc(0, -13, 9.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#14100c';
  ctx.beginPath(); ctx.ellipse(flip * 1.5, -12, 6.4, 6.8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd9a0';
  ctx.beginPath();
  ctx.arc(flip * 1.5 - 2.6, -12.5, 1.35, 0, Math.PI * 2);
  ctx.arc(flip * 1.5 + 2.6, -12.5, 1.35, 0, Math.PI * 2);
  ctx.fill();
  // Arm + lantern, held out toward the facing side.
  const lx = flip * 16;
  const ly = 2 + Math.sin(p.walkPhase * 0.9) * (p.moving ? 2.2 : 0.6);
  ctx.strokeStyle = '#22364a';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(flip * 7, -2);
  ctx.lineTo(lx, ly - 6);
  ctx.stroke();
  glowDot(ctx, lx, ly, 34, 'rgba(255,179,71,', 0.55);
  ctx.fillStyle = '#3a2c14';
  roundRect(ctx, lx - 5.5, ly - 8, 11, 15, 2.5); ctx.fill();
  const flame = 1 + Math.sin(state.time * 13) * 0.14;
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.ellipse(lx, ly, 3.4 * flame, 5 * flame, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath(); ctx.arc(lx, ly + 1.6, 1.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawDarkness(ctx, state) {
  const radius = lanternRadius(state);
  const p = state.player;
  const r = visibleRange(state);
  for (let y = r.y0; y <= r.y1; y++) {
    for (let x = r.x0; x <= r.x1; x++) {
      const d = Math.hypot(x - p.px, y - p.py);
      let alpha;
      if (d <= radius - 1.1) alpha = 0;
      else if (d >= radius + 0.9) alpha = state.explored.has(cellKey(x, y)) ? 0.44 : 0.83;
      else {
        const t = (d - (radius - 1.1)) / 2;
        const far = state.explored.has(cellKey(x, y)) ? 0.44 : 0.83;
        alpha = far * (t * t * (3 - 2 * t));
      }
      if (alpha <= 0.01) continue;
      ctx.fillStyle = `rgba(3,6,9,${alpha.toFixed(3)})`;
      ctx.fillRect((x - state.cam.x) * TILE - 1, (y - state.cam.y) * TILE - 1, TILE + 2, TILE + 2);
    }
  }
  // Soft radial falloff so the lantern edge never looks like a grid.
  const c = centre(state, p.px, p.py);
  const g = ctx.createRadialGradient(c.x, c.y, radius * TILE * 0.45, c.x, c.y, radius * TILE * 1.35);
  g.addColorStop(0, 'rgba(2,5,8,0)');
  g.addColorStop(1, 'rgba(2,5,8,0.42)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function drawLanternGlow(ctx, state) {
  const p = state.player;
  const c = centre(state, p.px, p.py);
  const radius = lanternRadius(state) * TILE;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, radius);
  const strength = 0.16 + 0.14 * (state.lantern / 100);
  g.addColorStop(0, `rgba(255,170,80,${strength.toFixed(3)})`);
  g.addColorStop(0.55, `rgba(255,140,50,${(strength * 0.4).toFixed(3)})`);
  g.addColorStop(1, 'rgba(255,140,50,0)');
  ctx.fillStyle = g;
  ctx.fillRect(c.x - radius, c.y - radius, radius * 2, radius * 2);
  ctx.restore();
}

function drawPathDots(ctx, state) {
  if (!state.pathQueue.length) return;
  ctx.fillStyle = 'rgba(255,209,102,0.75)';
  for (const cell of state.pathQueue) {
    const c = centre(state, cell.x, cell.y);
    ctx.beginPath();
    ctx.arc(c.x, c.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCompassChevrons(ctx, state) {
  const compass = state.compass;
  if (!compass.cells.length || state.time > compass.until) return;
  const fade = Math.min(1, (compass.until - state.time) / 0.6);
  compass.cells.forEach((cell, i) => {
    const c = centre(state, cell.x, cell.y);
    const pulse = 0.7 + 0.3 * Math.sin(state.time * 8 - i * 0.9);
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(Math.PI / 4);
    ctx.globalAlpha = fade * pulse * (1 - i / (compass.cells.length + 2));
    ctx.fillStyle = UI.exit;
    const s = 11;
    ctx.fillRect(-s / 2, -s / 2, s, s);
    ctx.restore();
  });
  ctx.globalAlpha = 1;
}

function drawToasts(ctx, state) {
  let y = 34;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const toast of state.toasts) {
    const t = toast.t / toast.max;
    const alpha = t < 0.12 ? t / 0.12 : t > 0.8 ? (1 - t) / 0.2 : 1;
    ctx.font = `700 19px ${FONT_UI}`;
    const w = ctx.measureText(toast.text).width + 44;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(8,14,18,0.82)';
    roundRect(ctx, VIEW_W / 2 - w / 2, y - 19, w, 38, 19);
    ctx.fill();
    ctx.strokeStyle = UI.panelEdge;
    ctx.stroke();
    ctx.fillStyle = toast.color || UI.ink;
    ctx.fillText(toast.text, VIEW_W / 2, y + 1);
    ctx.globalAlpha = 1;
    y += 48;
  }
  ctx.textBaseline = 'alphabetic';
}
