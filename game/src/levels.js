// Emberdeep — the eight depths: size, hazards, par time and stone palette.
// Past the eighth, depths keep growing with cycled palettes (endless descent).

const BIOMES = [
  { name: 'Verdigris Halls', floorA: '#1d3532', floorB: '#18302d', wallTop: '#3f7a6e', wallSide: '#23463f', wallEdge: '#57a08c', accent: '#4ef0d0', glow: 'rgba(78,240,208,' },
  { name: 'Emberdeep',       floorA: '#35231d', floorB: '#2d1e19', wallTop: '#8a5138', wallSide: '#4c2c1e', wallEdge: '#c07a4a', accent: '#ffb347', glow: 'rgba(255,160,70,' },
  { name: 'Violet Gloom',    floorA: '#2a2138', floorB: '#241c30', wallTop: '#5d4a86', wallSide: '#372a52', wallEdge: '#8670b8', accent: '#c9a7ff', glow: 'rgba(180,140,255,' },
  { name: 'Sunken Gold',     floorA: '#33301c', floorB: '#2b2817', wallTop: '#8a7a3a', wallSide: '#4f4620', wallEdge: '#c2ab54', accent: '#ffd166', glow: 'rgba(255,205,90,' },
  { name: 'Abyssal Blue',    floorA: '#1b2a3d', floorB: '#162334', wallTop: '#3a5f8a', wallSide: '#223a56', wallEdge: '#5d8cc0', accent: '#6ec6ff', glow: 'rgba(110,198,255,' },
  { name: 'Moss Crypt',      floorA: '#22331d', floorB: '#1c2b18', wallTop: '#4f7a3a', wallSide: '#2f4c22', wallEdge: '#76a855', accent: '#b6f09a', glow: 'rgba(160,240,140,' },
  { name: 'Obsidian Choir',  floorA: '#26222c', floorB: '#1f1c25', wallTop: '#4c4658', wallSide: '#2b2733', wallEdge: '#7a728c', accent: '#ff7a9a', glow: 'rgba(255,120,160,' },
  { name: 'The Heart',       floorA: '#381d24', floorB: '#2f181e', wallTop: '#8a3a4c', wallSide: '#4f2230', wallEdge: '#c05a72', accent: '#ffb3c2', glow: 'rgba(255,150,175,' },
];

export const LEVELS = [
  { cols: 15, rows: 11, doors: 1, embers: 6,  traps: 3,  oils: 2, braid: 0.10, par: 55 },
  { cols: 19, rows: 13, doors: 1, embers: 8,  traps: 5,  oils: 2, braid: 0.12, par: 80 },
  { cols: 23, rows: 15, doors: 2, embers: 10, traps: 7,  oils: 3, braid: 0.14, par: 110 },
  { cols: 25, rows: 17, doors: 2, embers: 12, traps: 9,  oils: 3, braid: 0.15, par: 140 },
  { cols: 27, rows: 19, doors: 3, embers: 14, traps: 11, oils: 4, braid: 0.16, par: 175 },
  { cols: 29, rows: 19, doors: 3, embers: 16, traps: 13, oils: 4, braid: 0.18, par: 205 },
  { cols: 31, rows: 21, doors: 4, embers: 18, traps: 16, oils: 5, braid: 0.20, par: 245 },
  { cols: 35, rows: 23, doors: 4, embers: 22, traps: 20, oils: 6, braid: 0.22, par: 300 },
];

/** Full definition for a 0-based level index; endless past the eighth depth. */
export function levelDef(index) {
  const biome = BIOMES[index % BIOMES.length];
  if (index < LEVELS.length) return { ...LEVELS[index], ...biome, depth: index + 1 };
  const extra = index - LEVELS.length + 1;
  return {
    cols: 35 + extra * 2, rows: 23 + extra * 2,
    doors: 4 + Math.min(3, extra), embers: 22 + extra * 2,
    traps: 20 + extra * 3, oils: 6 + extra,
    braid: 0.24, par: 300 + extra * 45,
    ...biome, name: `${biome.name} ${extra + 1}`, depth: index + 1,
  };
}
