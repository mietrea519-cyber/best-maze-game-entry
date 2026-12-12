// Emberdeep — the sidebar: depth name, timer, moves, score, lantern gauge,
// keys and embers, the explored map, objective, and clickable buttons.

import { SIDEBAR_X, CANVAS_H, UI, FONT_DISPLAY, FONT_UI, TUNING } from './config.js';
import { drawMinimap, roundRect } from './minimap.js';

export function formatTime(seconds) {
  const s = Math.max(0, seconds);
  const m = Math.floor(s / 60);
  const rest = s - m * 60;
  return `${m}:${rest < 10 ? '0' : ''}${rest.toFixed(1)}`;
}

const PAD = 18;
const INNER_X = SIDEBAR_X + PAD;
const INNER_W = 384 - PAD * 2;

/** Clickable sidebar buttons; main.js hit-tests clicks against these. */
export function sidebarButtons(state) {
  const y = 664;
  const gap = 10;
  const w = (INNER_W - gap * 2) / 3;
  return [
    { id: 'compass', x: INNER_X, y, w, h: 44, label: '✦ Compass', sub: `C · −${TUNING.compassCost}` },
    { id: 'restart', x: INNER_X + w + gap, y, w, h: 44, label: '↺ Restart', sub: 'R' },
    { id: 'mute', x: INNER_X + (w + gap) * 2, y, w, h: 44, label: state.audio.muted ? '♪ Sound off' : '♪ Sound on', sub: 'M' },
  ];
}

export function drawSidebar(ctx, state) {
  const { def } = state;
  ctx.save();
  const bg = ctx.createLinearGradient(SIDEBAR_X, 0, SIDEBAR_X + 384, 0);
  bg.addColorStop(0, '#0d151d');
  bg.addColorStop(1, '#0a1118');
  ctx.fillStyle = bg;
  ctx.fillRect(SIDEBAR_X, 0, 384, CANVAS_H);
  ctx.fillStyle = 'rgba(255,179,71,0.35)';
  ctx.fillRect(SIDEBAR_X, 0, 2, CANVAS_H);

  // Title + depth.
  ctx.textAlign = 'left';
  ctx.fillStyle = UI.amber;
  ctx.font = `700 30px ${FONT_DISPLAY}`;
  ctx.fillText('EMBERDEEP', INNER_X, 46);
  ctx.fillStyle = UI.dim;
  ctx.font = `600 13px ${FONT_UI}`;
  ctx.fillText(`DEPTH ${def.depth} · ${def.name.toUpperCase()} · ${state.maze.cols}×${state.maze.rows}`, INNER_X, 70);

  divider(ctx, 86);

  // Timer (the run is timed) beside moves + score (and counted).
  label(ctx, 'TIME', INNER_X, 112);
  const overPar = state.elapsed > def.par;
  ctx.fillStyle = overPar ? UI.danger : UI.ink;
  ctx.font = `800 44px ${FONT_UI}`;
  ctx.fillText(formatTime(state.elapsed), INNER_X, 156);
  ctx.fillStyle = UI.faint;
  ctx.font = `600 13px ${FONT_UI}`;
  ctx.fillText(`par ${formatTime(def.par)}`, INNER_X + 2, 178);

  const colX = INNER_X + 196;
  label(ctx, 'MOVES', colX, 112);
  ctx.fillStyle = UI.ink;
  ctx.font = `800 30px ${FONT_UI}`;
  ctx.fillText(String(state.moves), colX, 144);
  label(ctx, 'SCORE', colX, 172);
  ctx.fillStyle = UI.gold;
  ctx.font = `800 30px ${FONT_UI}`;
  ctx.fillText(state.score.toLocaleString('en-US'), colX, 204);

  divider(ctx, 222);

  // Lantern gauge: it drains, oil refills it, darkness ends the run.
  label(ctx, 'LANTERN', INNER_X, 246);
  const barX = INNER_X + 92, barW = INNER_W - 92 - 52;
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  roundRect(ctx, barX, 234, barW, 14, 7); ctx.fill();
  const frac = Math.max(0, Math.min(1, state.lantern / 100));
  const barGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
  barGrad.addColorStop(0, '#ff8c3b');
  barGrad.addColorStop(1, '#ffd166');
  ctx.fillStyle = state.lantern < 25 ? UI.danger : barGrad;
  if (frac > 0.01) { roundRect(ctx, barX, 234, Math.max(14, barW * frac), 14, 7); ctx.fill(); }
  ctx.fillStyle = UI.ink;
  ctx.font = `700 15px ${FONT_UI}`;
  ctx.fillText(`${Math.ceil(state.lantern)}%`, barX + barW + 10, 247);

  // Keys held + embers gathered.
  drawKeyIcon(ctx, INNER_X + 12, 278);
  ctx.fillStyle = UI.ink;
  ctx.font = `700 17px ${FONT_UI}`;
  const doorsLeft = state.features.doors.filter((d) => !d.opened).length;
  ctx.fillText(`× ${state.keysHeld}`, INNER_X + 32, 284);
  ctx.fillStyle = UI.faint;
  ctx.font = `600 13px ${FONT_UI}`;
  ctx.fillText(doorsLeft ? `${doorsLeft} locked gate${doorsLeft > 1 ? 's' : ''}` : 'all gates open', INNER_X + 74, 284);

  drawEmberIcon(ctx, INNER_X + 216, 278);
  ctx.fillStyle = UI.ink;
  ctx.font = `700 17px ${FONT_UI}`;
  ctx.fillText(`${state.embersGot} / ${state.features.embers.length}`, INNER_X + 234, 284);
  ctx.fillStyle = UI.faint;
  ctx.font = `600 13px ${FONT_UI}`;
  ctx.fillText('embers', INNER_X + 292, 284);

  divider(ctx, 304);

  // The map that fills as you go.
  label(ctx, 'MAP — FILLS AS YOU EXPLORE', INNER_X, 328);
  drawMinimap(ctx, state, { x: INNER_X, y: 340, w: INNER_W, h: 238 });

  // Objective, one line that always says what the run wants next.
  ctx.fillStyle = UI.dim;
  ctx.font = `600 15px ${FONT_UI}`;
  wrapText(ctx, objectiveText(state), INNER_X, 624, INNER_W, 20);

  // Buttons.
  for (const btn of sidebarButtons(state)) drawButton(ctx, state, btn);

  ctx.fillStyle = UI.faint;
  ctx.font = `600 12.5px ${FONT_UI}`;
  ctx.textAlign = 'center';
  ctx.fillText('Arrows / WASD move · click a corridor to walk there', SIDEBAR_X + 192, 736);
  ctx.fillText('Thorns cost +4s · oil feeds the lantern · P pauses', SIDEBAR_X + 192, 756);
  ctx.textAlign = 'left';
  ctx.restore();
}

function objectiveText(state) {
  const doorsLeft = state.features.doors.filter((d) => !d.opened).length;
  if (state.screen !== 'playing') return 'Carry the lantern down. Find the exit beacon before the dark does.';
  if (doorsLeft > 0 && state.keysHeld === 0) return 'Objective: find a brass key — a locked gate bars the way out.';
  if (doorsLeft > 0) return 'Objective: spend the brass key on the locked gate, then reach the EXIT beacon.';
  return 'Objective: reach the EXIT beacon. Embers are worth the detour.';
}

function label(ctx, text, x, y) {
  ctx.fillStyle = UI.faint;
  ctx.font = `700 12px ${FONT_UI}`;
  ctx.fillText(text, x, y);
}

function divider(ctx, y) {
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  ctx.fillRect(INNER_X, y, INNER_W, 1);
}

function drawButton(ctx, state, btn) {
  const cooling = btn.id === 'compass' && state.time < state.compassReadyAt;
  ctx.fillStyle = cooling ? 'rgba(255,255,255,0.04)' : 'rgba(255,179,71,0.10)';
  roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 9); ctx.fill();
  ctx.strokeStyle = cooling ? 'rgba(255,255,255,0.10)' : UI.panelEdge;
  ctx.lineWidth = 1;
  roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 9); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = cooling ? UI.faint : UI.ink;
  ctx.font = `700 15px ${FONT_UI}`;
  ctx.fillText(btn.label, btn.x + btn.w / 2, btn.y + 20);
  ctx.fillStyle = UI.faint;
  ctx.font = `600 11px ${FONT_UI}`;
  ctx.fillText(btn.sub, btn.x + btn.w / 2, btn.y + 36);
  ctx.textAlign = 'left';
}

function drawKeyIcon(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.5);
  ctx.strokeStyle = UI.gold;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(-6, 0, 5, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-2, 0); ctx.lineTo(11, 0); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(6, 0); ctx.lineTo(6, 5);
  ctx.moveTo(11, 0); ctx.lineTo(11, 6);
  ctx.stroke();
  ctx.restore();
}

function drawEmberIcon(ctx, x, y) {
  ctx.fillStyle = '#ff8c3b';
  ctx.beginPath(); ctx.ellipse(x, y, 6, 8.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.ellipse(x, y + 2, 3, 4.6, 0, 0, Math.PI * 2); ctx.fill();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      line = word;
      yy += lineHeight;
    } else line = trial;
  }
  if (line) ctx.fillText(line, x, yy);
}
