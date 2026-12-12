// Emberdeep — click-to-move routing and the compass pulse's guidance.

import { solvePath, doorEdgeKey } from './maze-generator.js';

/** Door edges that currently block movement (locked and unopened). */
export function lockedDoorEdges(features) {
  return new Set(features.doors.filter((d) => !d.opened).map((d) => d.edge));
}

/**
 * Path for a mouse click. Locked doors count as passable only while the
 * player carries a key to spend on them; otherwise the route goes around.
 */
export function findClickPath(maze, features, from, to, keysHeld) {
  const blocked = keysHeld > 0 ? null : lockedDoorEdges(features);
  return solvePath(maze, from, to, blocked);
}

/**
 * Where the compass points: straight to the exit when reachable with the
 * keys in hand, otherwise to the nearest key still lying in the dark.
 * Returns { path, target } where target is 'exit' or 'key'.
 */
export function compassGuidance(maze, features, from, keysHeld) {
  const blocked = keysHeld > 0 ? null : lockedDoorEdges(features);
  const toExit = solvePath(maze, from, features.exit, blocked);
  if (toExit) return { path: toExit, target: 'exit' };
  let best = null;
  for (const key of features.keys) {
    if (key.taken) continue;
    const path = solvePath(maze, from, key, lockedDoorEdges(features));
    if (path && (!best || path.length < best.path.length)) best = { path, target: 'key' };
  }
  return best;
}

/** The locked door on the edge from (x,y) toward dirName, or null. */
export function doorOnEdge(features, x, y, dirName) {
  const edge = doorEdgeKey(x, y, dirName);
  return features.doors.find((d) => d.edge === edge && !d.opened) || null;
}
