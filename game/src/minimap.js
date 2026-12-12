// Emberdeep — the explored map in the sidebar. It fills in cell by cell as
// the lantern reveals the maze; the exit beacon is always marked so the way
// out is worth hunting for, keys and embers appear once seen.

import { cellKey, cellAt, DIRS } from './maze-generator.js';
import { UI, FONT_UI } from './config.js';

/** Fraction of the maze the player has revealed, 0..1. */
export function exploredFraction(state) {
  return state.explored.size / (state.maze.cols * state.maze.rows);
}

export function drawMinimap(ctx, state, rect) {
  const { maze, features, explored, player, def } = state;
  const { x, y, w, h } = rect;

  ctx.save();
  ctx.fillStyle = '#0b1218';
  ctx.strokeStyle = UI.panelEdge;
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill(); ctx.stroke();
  ctx.clip();

  const cw = w / maze.cols;
  const ch = h / maze.rows;
  const cell = Math.min(cw, ch);
  const ox = x + (w - cell * maze.cols) / 2;
  const oy = y + (h - cell * maze.rows) / 2;

  // Explored floor first, then the walls between explored cells.
  for (const key of explored) {
    const [cx, cy] = key.split(',').map(Number);
    ctx.fillStyle = 'rgba(214,226,210,0.30)';
    ctx.fillRect(ox + cx * cell, oy + cy * cell, cell, cell);
  }
  ctx.strokeStyle = 'rgba(236,229,211,0.85)';
  ctx.lineWidth = Math.max(1, cell * 0.16);
  ctx.beginPath();
  for (const key of explored) {
    const [cx, cy] = key.split(',').map(Number);
    const c = cellAt(maze, cx, cy);
    const px = ox + cx * cell, py = oy + cy * cell;
    if (c.walls.n) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
    if (c.walls.w) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
    if (c.walls.e) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
    if (c.walls.s) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
  }
  ctx.stroke();

  // Locked doors the player has seen, as brass ticks.
  ctx.strokeStyle = UI.gold;
  ctx.lineWidth = Math.max(1.5, cell * 0.3);
  ctx.beginPath();
  for (const door of features.doors) {
    if (door.opened) continue;
    const seen = explored.has(cellKey(door.x, door.y))
      || explored.has(cellKey(door.x + (door.side === 'e' ? 1 : 0), door.y + (door.side === 's' ? 1 : 0)));
    if (!seen) continue;
    const px = ox + door.x * cell, py = oy + door.y * cell;
    if (door.side === 'e') { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
    else { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
  }
  ctx.stroke();

  const dot = (cx, cy, r, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ox + (cx + 0.5) * cell, oy + (cy + 0.5) * cell, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const ember of features.embers) {
    if (!ember.taken && explored.has(cellKey(ember.x, ember.y))) dot(ember.x, ember.y, cell * 0.16, UI.ember);
  }
  for (const key of features.keys) {
    if (!key.taken && explored.has(cellKey(key.x, key.y))) dot(key.x, key.y, cell * 0.24, UI.gold);
  }

  // The exit beacon: always marked, pulsing, so the goal stays findable.
  const ex = ox + (features.exit.x + 0.5) * cell;
  const ey = oy + (features.exit.y + 0.5) * cell;
  const pulse = 0.75 + 0.25 * Math.sin(state.time * 4);
  ctx.save();
  ctx.translate(ex, ey);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = UI.exit;
  const s = cell * 0.42 * pulse;
  ctx.fillRect(-s / 2, -s / 2, s, s);
  ctx.restore();
  ctx.strokeStyle = 'rgba(78,240,208,0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(ex, ey, cell * (0.55 + 0.18 * Math.sin(state.time * 4)), 0, Math.PI * 2);
  ctx.stroke();

  // Player: amber dot with a soft halo.
  const px = ox + (player.px + 0.5) * cell;
  const py = oy + (player.py + 0.5) * cell;
  const halo = ctx.createRadialGradient(px, py, 0, px, py, cell * 1.6);
  halo.addColorStop(0, 'rgba(255,179,71,0.55)');
  halo.addColorStop(1, 'rgba(255,179,71,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(px, py, cell * 1.6, 0, Math.PI * 2); ctx.fill();
  dot(player.px, player.py, Math.max(2, cell * 0.3), UI.amber);
  ctx.strokeStyle = '#2a1c08';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(px, py, Math.max(2, cell * 0.3), 0, Math.PI * 2); ctx.stroke();

  ctx.restore();

  // Caption row under the map.
  ctx.fillStyle = UI.faint;
  ctx.font = `600 11px ${FONT_UI}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const pct = Math.round(exploredFraction(state) * 100);
  ctx.fillText(`EXPLORED ${pct}%`, x + 2, y + h + 16);
  ctx.textAlign = 'right';
  ctx.fillStyle = def.accent;
  ctx.fillText('◆ EXIT BEACON', x + w - 2, y + h + 16);
  ctx.textAlign = 'left';
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
