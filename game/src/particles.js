// Emberdeep — sparks, dust and floating score text. Positions are in cell
// units so effects stick to the maze while the camera glides.

export function createParticles() {
  return { sparks: [], floaters: [] };
}

export function burst(particles, x, y, color, count = 16, speed = 2.4) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.9);
    particles.sparks.push({
      x, y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v - 0.8,
      life: 0, maxLife: 0.5 + Math.random() * 0.7,
      size: 0.035 + Math.random() * 0.06,
      color,
    });
  }
}

export function floatText(particles, x, y, text, color) {
  particles.floaters.push({ x, y, text, color, life: 0, maxLife: 1.25 });
}

export function updateParticles(particles, dt) {
  for (const s of particles.sparks) {
    s.life += dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vy += 2.2 * dt;      // gentle gravity, embers drift down
    s.vx *= 1 - 1.6 * dt;
  }
  particles.sparks = particles.sparks.filter((s) => s.life < s.maxLife);
  for (const f of particles.floaters) { f.life += dt; f.y -= 0.55 * dt; }
  particles.floaters = particles.floaters.filter((f) => f.life < f.maxLife);
}

/** Draw in world space; caller has applied camera transform (cell units). */
export function drawParticles(ctx, particles, tilePx) {
  for (const s of particles.sparks) {
    const t = 1 - s.life / s.maxLife;
    ctx.globalAlpha = t;
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(s.x * tilePx, s.y * tilePx, s.size * tilePx * (0.5 + t * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const f of particles.floaters) {
    const t = 1 - f.life / f.maxLife;
    ctx.globalAlpha = Math.min(1, t * 2);
    ctx.font = `700 ${Math.round(tilePx * 0.42)}px "Segoe UI", system-ui, sans-serif`;
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(5,8,10,0.75)';
    ctx.strokeText(f.text, f.x * tilePx, f.y * tilePx);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x * tilePx, f.y * tilePx);
  }
  ctx.globalAlpha = 1;
}
