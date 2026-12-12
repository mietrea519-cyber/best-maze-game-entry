// Emberdeep — the lantern-bearer: cell position, smooth gliding between
// cells, facing, and the walk bob the renderer animates.

import { TUNING } from './config.js';

export function createPlayer(start) {
  return {
    cx: start.x, cy: start.y,       // logical cell
    px: start.x, py: start.y,       // drawn position, in cell units
    tx: start.x, ty: start.y,       // cell being walked into
    moving: false,
    facing: 'e',
    walkPhase: 0,                   // advances while walking, drives the bob
    idlePhase: 0,
  };
}

/** Begin gliding into an adjacent cell. Caller has checked walls/doors. */
export function stepInto(player, nx, ny, dirName) {
  player.tx = nx;
  player.ty = ny;
  player.facing = dirName;
  player.moving = true;
}

/**
 * Advance the glide. Returns true on the frame the player arrives in the
 * target cell (the moment pickups, traps and the exit are checked).
 */
export function updatePlayerGlide(player, dt) {
  player.idlePhase += dt;
  if (!player.moving) return false;
  const speed = TUNING.playerSpeed * dt;
  const dx = player.tx - player.px;
  const dy = player.ty - player.py;
  const dist = Math.hypot(dx, dy);
  player.walkPhase += dt * 11;
  if (dist <= speed) {
    player.px = player.tx;
    player.py = player.ty;
    player.cx = player.tx;
    player.cy = player.ty;
    player.moving = false;
    return true;
  }
  player.px += (dx / dist) * speed;
  player.py += (dy / dist) * speed;
  return false;
}

/** Snap the player onto a cell (level start, screenshot staging). */
export function placePlayer(player, x, y) {
  player.cx = player.px = player.tx = x;
  player.cy = player.py = player.ty = y;
  player.moving = false;
}
