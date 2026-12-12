// Emberdeep — procedural mazes: recursive-backtracker carving, braiding for
// loops, then feature placement (locked doors + keys, embers, thorn traps,
// oil flasks) that always keeps the exit reachable.

import { shuffle } from './rng.js';

export const DIRS = [
  { name: 'n', dx: 0, dy: -1, opposite: 's' },
  { name: 'e', dx: 1, dy: 0, opposite: 'w' },
  { name: 's', dx: 0, dy: 1, opposite: 'n' },
  { name: 'w', dx: -1, dy: 0, opposite: 'e' },
];

export const cellKey = (x, y) => `${x},${y}`;

/** Canonical key for the edge a door sits on ('e' or 's' side of a cell). */
export function doorEdgeKey(x, y, dirName) {
  if (dirName === 'e') return `${x},${y},e`;
  if (dirName === 'w') return `${x - 1},${y},e`;
  if (dirName === 's') return `${x},${y},s`;
  return `${x},${y - 1},s`; // 'n'
}

export function inBounds(maze, x, y) {
  return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows;
}

/** Carve a perfect maze, then braid: knock out some dead-end walls so the
 *  maze has loops and route choices instead of one forced thread. */
export function generateMaze(cols, rows, braidChance, rng) {
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, seen: false });
    }
  }
  const maze = { cols, rows, cells };
  const at = (x, y) => cells[y * cols + x];

  const stack = [at(0, rows - 1)];
  stack[0].seen = true;
  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = cur.x + d.dx, ny = cur.y + d.dy;
      return inBounds(maze, nx, ny) && !at(nx, ny).seen;
    });
    if (options.length === 0) { stack.pop(); continue; }
    const dir = options[Math.floor(rng() * options.length)];
    const next = at(cur.x + dir.dx, cur.y + dir.dy);
    cur.walls[dir.name] = false;
    next.walls[dir.opposite] = false;
    next.seen = true;
    stack.push(next);
  }

  for (const cell of cells) {
    const open = DIRS.filter((d) => !cell.walls[d.name]);
    if (open.length !== 1 || rng() > braidChance) continue; // dead ends only
    const closed = DIRS.filter((d) => cell.walls[d.name]
      && inBounds(maze, cell.x + d.dx, cell.y + d.dy));
    if (closed.length === 0) continue;
    const dir = closed[Math.floor(rng() * closed.length)];
    cell.walls[dir.name] = false;
    at(cell.x + dir.dx, cell.y + dir.dy).walls[dir.opposite] = false;
  }
  return maze;
}

export const cellAt = (maze, x, y) => maze.cells[y * maze.cols + x];

/** Neighbours reachable through open walls; `blockedEdges` holds door keys
 *  that count as walls (locked doors), everything else is passable. */
export function openNeighbors(maze, x, y, blockedEdges = null) {
  const cell = cellAt(maze, x, y);
  const out = [];
  for (const dir of DIRS) {
    if (cell.walls[dir.name]) continue;
    const nx = x + dir.dx, ny = y + dir.dy;
    if (!inBounds(maze, nx, ny)) continue;
    if (blockedEdges && blockedEdges.has(doorEdgeKey(x, y, dir.name))) continue;
    out.push({ x: nx, y: ny, dir: dir.name });
  }
  return out;
}

/** Breadth-first distances from a cell, honouring blocked door edges. */
export function bfsDistances(maze, start, blockedEdges = null) {
  const dist = new Map([[cellKey(start.x, start.y), 0]]);
  const queue = [start];
  for (let i = 0; i < queue.length; i++) {
    const cur = queue[i];
    const d = dist.get(cellKey(cur.x, cur.y));
    for (const n of openNeighbors(maze, cur.x, cur.y, blockedEdges)) {
      const k = cellKey(n.x, n.y);
      if (!dist.has(k)) { dist.set(k, d + 1); queue.push(n); }
    }
  }
  return dist;
}

/** Shortest path (list of cells, start excluded) or null when unreachable. */
export function solvePath(maze, start, goal, blockedEdges = null) {
  const prev = new Map([[cellKey(start.x, start.y), null]]);
  const queue = [start];
  for (let i = 0; i < queue.length; i++) {
    const cur = queue[i];
    if (cur.x === goal.x && cur.y === goal.y) break;
    for (const n of openNeighbors(maze, cur.x, cur.y, blockedEdges)) {
      const k = cellKey(n.x, n.y);
      if (!prev.has(k)) { prev.set(k, cur); queue.push(n); }
    }
  }
  if (!prev.has(cellKey(goal.x, goal.y))) return null;
  const path = [];
  let cur = goal;
  while (cur && !(cur.x === start.x && cur.y === start.y)) {
    path.push({ x: cur.x, y: cur.y });
    cur = prev.get(cellKey(cur.x, cur.y));
  }
  return path.reverse();
}

/**
 * Place start, exit, doors+keys, embers, traps and oil.
 * Exit is the cell farthest from the start. Doors sit on the solution path;
 * each key hides in the region reachable before its door (earlier doors
 * counted open), so the level is always solvable in order.
 */
export function placeFeatures(maze, def, rng) {
  const start = { x: 0, y: maze.rows - 1 };
  const distFromStart = bfsDistances(maze, start);
  let exit = start, best = -1;
  for (const [k, d] of distFromStart) {
    if (d > best) { best = d; const [x, y] = k.split(',').map(Number); exit = { x, y }; }
  }
  const solution = solvePath(maze, start, exit) || [];
  const onSolution = new Set(solution.map((c) => cellKey(c.x, c.y)));
  const taken = new Set([cellKey(start.x, start.y), cellKey(exit.x, exit.y)]);

  // Locked doors along the solution, spread out, never next to the start.
  const doors = [];
  const doorEdges = new Set();
  const usable = solution.slice(3, -1);
  for (let i = 0; i < def.doors && usable.length > 0; i++) {
    const idx = Math.floor(((i + 1) * usable.length) / (def.doors + 1));
    const cell = usable[Math.min(idx, usable.length - 1)];
    const prevCell = solution[solution.indexOf(cell) - 1] || start;
    const dir = DIRS.find((d) => prevCell.x + d.dx === cell.x && prevCell.y + d.dy === cell.y);
    const edge = doorEdgeKey(prevCell.x, prevCell.y, dir.name);
    if (doorEdges.has(edge)) continue;
    doorEdges.add(edge);
    const [dx, dy, side] = edge.split(',');
    doors.push({ x: Number(dx), y: Number(dy), side, opened: false, edge });
  }

  // One brass key per door, deep in the region reachable before that door.
  const keys = [];
  const stillLocked = new Set(doorEdges);
  for (const door of doors) {
    const region = bfsDistances(maze, start, stillLocked);
    const candidates = [...region.entries()]
      .filter(([k]) => !taken.has(k) && !onSolution.has(k))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 14);
    const pool = candidates.length ? candidates
      : [...region.entries()].filter(([k]) => !taken.has(k));
    if (pool.length) {
      const [k] = pool[Math.floor(rng() * pool.length)];
      const [x, y] = k.split(',').map(Number);
      keys.push({ x, y, taken: false });
      taken.add(k);
    }
    stillLocked.delete(door.edge); // this door counts as open for the next key
  }

  const freeCells = shuffle(rng, maze.cells
    .map((c) => ({ x: c.x, y: c.y }))
    .filter((c) => !taken.has(cellKey(c.x, c.y))));
  const deadEnds = freeCells.filter((c) =>
    DIRS.filter((d) => !cellAt(maze, c.x, c.y).walls[d.name]).length === 1);
  const offPath = freeCells.filter((c) => !onSolution.has(cellKey(c.x, c.y)));

  const scatter = (count, pools) => {
    const placed = [];
    for (const pool of pools) {
      for (const c of pool) {
        if (placed.length >= count) return placed;
        const k = cellKey(c.x, c.y);
        if (taken.has(k)) continue;
        taken.add(k);
        placed.push({ x: c.x, y: c.y, taken: false });
      }
    }
    return placed;
  };

  const embers = scatter(def.embers, [deadEnds, offPath, freeCells]);
  // Thorns favour the solution path: the obvious route bites, detours are safe.
  const pathCells = shuffle(rng, solution.slice(2, -1).map((c) => ({ ...c })));
  const traps = scatter(def.traps, [pathCells, freeCells])
    .map((t) => ({ ...t, sprung: false }));
  const oils = scatter(def.oils, [offPath, freeCells]);

  return { start, exit, solution, doors, keys, embers, traps, oils };
}
