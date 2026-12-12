// Emberdeep — shared layout, palette and tuning constants.

export const CANVAS_W = 1280;
export const CANVAS_H = 800;
export const VIEW_W = 896;          // maze viewport (left of the sidebar)
export const VIEW_H = 800;
export const SIDEBAR_X = 896;       // sidebar starts here, 384px wide
export const TILE = 48;             // world pixels per maze cell

export const FONT_DISPLAY = 'Georgia, "Palatino Linotype", "Book Antiqua", serif';
export const FONT_UI = '"Segoe UI", system-ui, "Helvetica Neue", sans-serif';

export const UI = {
  ink: '#ece5d3',
  dim: '#9db0ac',
  faint: '#63766f',
  amber: '#ffb347',
  ember: '#ff8c3b',
  gold: '#ffd166',
  exit: '#4ef0d0',
  danger: '#ff5d5d',
  panel: '#101820',
  panelEdge: 'rgba(255,179,71,0.22)',
  pageBg: '#0a1016',
};

export const TUNING = {
  playerSpeed: 7.2,        // cells per second while walking
  lanternDrainPerSec: 0.55,
  lanternOilRefill: 42,
  lanternRadiusMin: 3.1,   // cells of clear sight on a dying lantern
  lanternRadiusMax: 5.9,   // cells of clear sight on a full lantern
  trapTimePenalty: 4,      // seconds added when thorns bite
  emberScore: 150,
  allEmbersBonus: 500,
  compassCost: 25,
  compassCooldownSec: 4,
  compassPathCells: 7,
};
