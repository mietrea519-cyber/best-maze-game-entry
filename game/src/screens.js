// Emberdeep — title, level-complete, game-over and pause screens, drawn
// over the living maze so the game never leaves the frame.

import { CANVAS_W, CANVAS_H, UI, FONT_DISPLAY, FONT_UI } from './config.js';
import { roundRect } from './minimap.js';
import { formatTime } from './hud.js';

/** Depth chips on the title screen; main.js hit-tests clicks. */
export function titleDepthChips() {
  const chips = [];
  const w = 54, gap = 10;
  const total = w * 8 + gap * 7;
  const x0 = (CANVAS_W - total) / 2;
  for (let i = 0; i < 8; i++) chips.push({ level: i, x: x0 + i * (w + gap), y: 646, w, h: 40 });
  return chips;
}

export function drawTitleScreen(ctx, state) {
  dim(ctx, 0.62);
  ctx.textAlign = 'center';

  ctx.fillStyle = UI.amber;
  ctx.font = `700 26px ${FONT_UI}`;
  ctx.fillText('✦  A  L A N T E R N  M A Z E  ✦', CANVAS_W / 2, 128);

  ctx.save();
  ctx.shadowColor = 'rgba(255,140,59,0.65)';
  ctx.shadowBlur = 42;
  ctx.fillStyle = '#ffe9c4';
  ctx.font = `700 118px ${FONT_DISPLAY}`;
  ctx.fillText('EMBERDEEP', CANVAS_W / 2, 238);
  ctx.restore();

  ctx.fillStyle = UI.ink;
  ctx.font = `italic 600 23px ${FONT_DISPLAY}`;
  ctx.fillText('Eight sunken mazes. One lantern. The way out glows — reach it before the dark does.', CANVAS_W / 2 - 60, 288);

  const features = [
    ['🔑', 'Brass keys open locked gates', 'the short way is barred; hunt the key first'],
    ['✦', 'Embers reward the detour', '+150 each, +500 for them all — wrong turns can pay'],
    ['♆', 'Thorn traps bite the clock', 'step on one and the run costs +4 seconds'],
    ['◐', 'Your lantern is always dying', 'oil flasks feed it; at 0% the dark takes you'],
    ['🧭', 'Compass pulse (C) for −25', 'a trail of light toward the exit — or the key you need'],
  ];
  let y = 348;
  for (const [icon, head, sub] of features) {
    ctx.textAlign = 'right';
    ctx.font = `400 26px ${FONT_UI}`;
    ctx.fillStyle = UI.amber;
    ctx.fillText(icon, CANVAS_W / 2 - 330, y);
    ctx.textAlign = 'left';
    ctx.fillStyle = UI.ink;
    ctx.font = `700 21px ${FONT_UI}`;
    ctx.fillText(head, CANVAS_W / 2 - 306, y);
    ctx.fillStyle = UI.dim;
    ctx.font = `600 16px ${FONT_UI}`;
    ctx.fillText(sub, CANVAS_W / 2 - 306, y + 22);
    y += 52;
  }

  ctx.textAlign = 'center';
  const pulse = 0.72 + 0.28 * Math.sin(state.time * 3.4);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = UI.gold;
  ctx.font = `800 27px ${FONT_UI}`;
  ctx.fillText('Press ENTER or click to descend', CANVAS_W / 2, 614);
  ctx.globalAlpha = 1;

  ctx.fillStyle = UI.faint;
  ctx.font = `700 12px ${FONT_UI}`;
  ctx.fillText('OR START AT A DEPTH', CANVAS_W / 2, 638);
  for (const chip of titleDepthChips()) {
    ctx.fillStyle = 'rgba(255,179,71,0.10)';
    roundRect(ctx, chip.x, chip.y, chip.w, chip.h, 9); ctx.fill();
    ctx.strokeStyle = UI.panelEdge;
    roundRect(ctx, chip.x, chip.y, chip.w, chip.h, 9); ctx.stroke();
    ctx.fillStyle = UI.ink;
    ctx.font = `800 19px ${FONT_UI}`;
    ctx.fillText(String(chip.level + 1), chip.x + chip.w / 2, chip.y + 27);
  }

  ctx.fillStyle = UI.dim;
  ctx.font = `600 15px ${FONT_UI}`;
  ctx.fillText('Arrows / WASD to walk · click any corridor and the bearer pathfinds there · M sound · P pause', CANVAS_W / 2, 724);
  ctx.textAlign = 'left';
}

export function drawCompleteScreen(ctx, state) {
  dim(ctx, 0.55);
  const s = state.completeStats;
  const panel = { x: CANVAS_W / 2 - 300, y: 96, w: 600, h: 608 };
  panelBox(ctx, panel, UI.exit);

  ctx.textAlign = 'center';
  ctx.fillStyle = UI.exit;
  ctx.font = `800 20px ${FONT_UI}`;
  ctx.fillText('✦  THE BEACON FLARES  ✦', CANVAS_W / 2, panel.y + 52);
  ctx.fillStyle = '#ffe9c4';
  ctx.font = `700 52px ${FONT_DISPLAY}`;
  ctx.fillText(`Depth ${state.def.depth} cleared`, CANVAS_W / 2, panel.y + 108);
  ctx.fillStyle = UI.dim;
  ctx.font = `italic 600 19px ${FONT_DISPLAY}`;
  ctx.fillText(state.def.name, CANVAS_W / 2, panel.y + 138);

  drawStars(ctx, CANVAS_W / 2, panel.y + 188, s.stars);

  const rows = [
    ['Time', `${formatTime(s.time)}  (par ${formatTime(s.par)})`, s.time <= s.par],
    ['Moves', String(s.moves), null],
    ['Embers', `${s.embersGot} / ${s.embersTotal}${s.embersGot === s.embersTotal ? '  ·  all of them!' : ''}`, s.embersGot === s.embersTotal ? true : null],
    ['Thorns sprung', String(s.traps), s.traps === 0],
    ['Map explored', `${Math.round(s.exploredPct * 100)}%`, null],
    ['Depth score', `+${s.levelScore.toLocaleString('en-US')}`, true],
  ];
  let y = panel.y + 248;
  for (const [name, value, good] of rows) {
    ctx.textAlign = 'left';
    ctx.fillStyle = UI.dim;
    ctx.font = `600 19px ${FONT_UI}`;
    ctx.fillText(name, panel.x + 72, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = good === true ? UI.gold : good === false ? UI.danger : UI.ink;
    ctx.font = `800 21px ${FONT_UI}`;
    ctx.fillText(value, panel.x + panel.w - 72, y);
    y += 42;
  }

  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.moveTo(panel.x + 72, y - 24);
  ctx.lineTo(panel.x + panel.w - 72, y - 24);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = UI.dim;
  ctx.font = `700 19px ${FONT_UI}`;
  ctx.fillText('Total score', panel.x + 72, y + 8);
  ctx.textAlign = 'right';
  ctx.fillStyle = UI.gold;
  ctx.font = `800 30px ${FONT_UI}`;
  ctx.fillText(s.totalScore.toLocaleString('en-US'), panel.x + panel.w - 72, y + 10);

  const pulse = 0.72 + 0.28 * Math.sin(state.time * 3.4);
  ctx.globalAlpha = pulse;
  ctx.textAlign = 'center';
  ctx.fillStyle = UI.exit;
  ctx.font = `800 23px ${FONT_UI}`;
  ctx.fillText(`ENTER / click — descend to Depth ${state.def.depth + 1}`, CANVAS_W / 2, panel.y + panel.h - 34);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

export function drawGameOverScreen(ctx, state) {
  dim(ctx, 0.78);
  const panel = { x: CANVAS_W / 2 - 290, y: 190, w: 580, h: 420 };
  panelBox(ctx, panel, UI.danger);
  ctx.textAlign = 'center';
  ctx.fillStyle = UI.danger;
  ctx.font = `800 20px ${FONT_UI}`;
  ctx.fillText('◐  THE LANTERN DIES  ◐', CANVAS_W / 2, panel.y + 58);
  ctx.fillStyle = '#f3e2d8';
  ctx.font = `700 54px ${FONT_DISPLAY}`;
  ctx.fillText('The dark takes you', CANVAS_W / 2, panel.y + 122);
  ctx.fillStyle = UI.dim;
  ctx.font = `italic 600 20px ${FONT_DISPLAY}`;
  ctx.fillText(`Depth ${state.def.depth} · ${state.def.name} keeps its secret a little longer.`, CANVAS_W / 2, panel.y + 160);

  ctx.fillStyle = UI.ink;
  ctx.font = `700 21px ${FONT_UI}`;
  ctx.fillText(`Survived ${formatTime(state.elapsed)} · ${state.moves} moves · ${state.embersGot} embers`, CANVAS_W / 2, panel.y + 228);
  ctx.fillStyle = UI.gold;
  ctx.font = `800 30px ${FONT_UI}`;
  ctx.fillText(`Score ${state.score.toLocaleString('en-US')}`, CANVAS_W / 2, panel.y + 276);

  const pulse = 0.72 + 0.28 * Math.sin(state.time * 3.4);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = UI.amber;
  ctx.font = `800 24px ${FONT_UI}`;
  ctx.fillText('ENTER / click — relight and retry this depth', CANVAS_W / 2, panel.y + panel.h - 48);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

export function drawPausedScreen(ctx, state) {
  dim(ctx, 0.55);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9c4';
  ctx.font = `700 64px ${FONT_DISPLAY}`;
  ctx.fillText('Paused', CANVAS_W / 2, CANVAS_H / 2 - 16);
  ctx.fillStyle = UI.dim;
  ctx.font = `600 20px ${FONT_UI}`;
  ctx.fillText('The lantern waits. Press P or click to walk on.', CANVAS_W / 2, CANVAS_H / 2 + 30);
  ctx.textAlign = 'left';
  void state;
}

function dim(ctx, alpha) {
  ctx.fillStyle = `rgba(4,8,11,${alpha})`;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
}

function panelBox(ctx, panel, accent) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 50;
  ctx.fillStyle = 'rgba(13,20,27,0.96)';
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 18);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 2;
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 18);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawStars(ctx, cx, cy, earned) {
  for (let i = 0; i < 3; i++) {
    const x = cx + (i - 1) * 74;
    ctx.save();
    ctx.translate(x, cy);
    ctx.beginPath();
    for (let p = 0; p < 10; p++) {
      const r = p % 2 === 0 ? 26 : 11;
      const a = -Math.PI / 2 + (p * Math.PI) / 5;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      if (p === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    if (i < earned) {
      ctx.shadowColor = 'rgba(255,209,102,0.8)';
      ctx.shadowBlur = 18;
      ctx.fillStyle = UI.gold;
      ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(236,229,211,0.35)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }
}
