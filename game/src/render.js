// RUBE DRAFT — the blueprint renderer. Everything is drawn on one canvas as
// line art on navy paper: a grid, white ink parts, stress that warms from
// white to amber to red, and the particle field for sparks, smoke and confetti.

import { PALETTE, WORLD } from './config.js';

export class ParticleField {
  constructor() {
    this.particles = [];
  }

  spawnSparks(x, y, random) {
    for (let i = 0; i < 14; i += 1) {
      const angle = random() * Math.PI * 2;
      const speed = 60 + random() * 180;
      this.particles.push({
        kind: 'spark', x, y,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 60,
        life: 0.45, age: 0, size: 2 + random() * 2,
      });
    }
  }

  spawnSmoke(x, y, random) {
    for (let i = 0; i < 18; i += 1) {
      const angle = random() * Math.PI * 2;
      const speed = 20 + random() * 60;
      this.particles.push({
        kind: 'smoke', x: x + (random() - 0.5) * 30, y: y + (random() - 0.5) * 30,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 40,
        life: 0.9, age: 0, size: 8 + random() * 14,
      });
    }
  }

  spawnConfetti(x, y, random) {
    const colours = [PALETTE.amber, PALETTE.cyan, PALETTE.green, PALETTE.red, PALETTE.ink];
    for (let i = 0; i < 60; i += 1) {
      const angle = -Math.PI / 2 + (random() - 0.5) * 2.2;
      const speed = 180 + random() * 260;
      this.particles.push({
        kind: 'confetti', x, y,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        life: 1.6 + random() * 0.8, age: 0, size: 4 + random() * 4,
        colour: colours[Math.floor(random() * colours.length)],
        spin: (random() - 0.5) * 12,
      });
    }
  }

  update(dt) {
    for (const p of this.particles) {
      p.age += dt;
      p.vy += (p.kind === 'confetti' ? 500 : 260) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.particles = this.particles.filter((p) => p.age < p.life && p.y < WORLD.height + 40);
  }

  draw(ctx) {
    for (const p of this.particles) {
      const fade = 1 - p.age / p.life;
      if (p.kind === 'spark') {
        ctx.strokeStyle = `rgba(255,176,32,${fade})`;
        ctx.lineWidth = p.size;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
        ctx.stroke();
      } else if (p.kind === 'smoke') {
        ctx.fillStyle = `rgba(180,195,205,${fade * 0.35})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1 + p.age), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.age * p.spin);
        ctx.fillStyle = p.colour;
        ctx.globalAlpha = fade;
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
      }
    }
  }
}

function strainColour(strain) {
  // 0 = ink white, 0.5 = amber, 1 = red; strain is 0..1 of the break limit.
  const t = Math.max(0, Math.min(1, strain));
  if (t < 0.5) return mixColour(PALETTE.ink, PALETTE.amber, t * 2);
  return mixColour(PALETTE.amber, PALETTE.red, (t - 0.5) * 2);
}

function mixColour(a, b, t) {
  const pa = parseColour(a);
  const pb = parseColour(b);
  const r = Math.round(pa[0] + (pb[0] - pa[0]) * t);
  const g = Math.round(pa[1] + (pb[1] - pa[1]) * t);
  const bl = Math.round(pa[2] + (pb[2] - pa[2]) * t);
  return `rgb(${r},${g},${bl})`;
}

function parseColour(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}

function drawGrid(ctx) {
  const gradient = ctx.createLinearGradient(0, 0, 0, WORLD.height);
  gradient.addColorStop(0, PALETTE.paperTop);
  gradient.addColorStop(1, PALETTE.paperBottom);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  ctx.lineWidth = 1;
  for (let x = 0; x <= WORLD.width; x += 32) {
    ctx.strokeStyle = x % 160 === 0 ? PALETTE.gridMajor : PALETTE.gridMinor;
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, WORLD.height);
    ctx.stroke();
  }
  for (let y = 0; y <= WORLD.height; y += 32) {
    ctx.strokeStyle = y % 160 === 0 ? PALETTE.gridMajor : PALETTE.gridMinor;
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(WORLD.width, y + 0.5);
    ctx.stroke();
  }
  // Blueprint border frame with corner ticks.
  ctx.strokeStyle = 'rgba(238,246,251,0.5)';
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, WORLD.width - 20, WORLD.height - 20);
}

function drawStatic(ctx, s) {
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineCap = 'round';
  ctx.lineWidth = s.thick;
  ctx.beginPath();
  ctx.moveTo(s.x1, s.y1);
  ctx.lineTo(s.x2, s.y2);
  ctx.stroke();
  // Hatch ticks under the surface, like a section drawing.
  const dx = s.x2 - s.x1;
  const dy = s.y2 - s.y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  ctx.strokeStyle = 'rgba(238,246,251,0.55)';
  ctx.lineWidth = 2;
  const step = 26;
  for (let d = 8; d < len - 4; d += step) {
    const px = s.x1 + (dx / len) * d;
    const py = s.y1 + (dy / len) * d;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + nx * 9, py + ny * 9);
    ctx.stroke();
  }
}

function drawStick(ctx, s) {
  const dx = s.b.x - s.a.x;
  const dy = s.b.y - s.a.y;
  const len = Math.hypot(dx, dy) || 1;
  const angle = Math.atan2(dy, dx);
  const strain = Number.isFinite(s.breakStrain)
    ? Math.abs(len - s.rest) / s.rest / s.breakStrain
    : 0;
  ctx.save();
  ctx.translate(s.a.x, s.a.y);
  ctx.rotate(angle);
  ctx.fillStyle = strainColour(strain);
  ctx.strokeStyle = 'rgba(12,42,71,0.85)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, 0, -s.thick / 2, len, s.thick, s.thick / 2);
  ctx.fill();
  ctx.stroke();
  // Wood grain: a centre line down the beam.
  ctx.strokeStyle = 'rgba(12,42,71,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(4, 0);
  ctx.lineTo(len - 4, 0);
  ctx.stroke();
  ctx.restore();
  // Joint rivets.
  for (const p of [s.a, s.b]) {
    ctx.fillStyle = PALETTE.paperBottom;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSpring(ctx, s) {
  const dx = s.b.x - s.a.x;
  const dy = s.b.y - s.a.y;
  const len = Math.hypot(dx, dy) || 1;
  const angle = Math.atan2(dy, dx);
  const coils = 8;
  ctx.save();
  ctx.translate(s.a.x, s.a.y);
  ctx.rotate(angle);
  ctx.strokeStyle = PALETTE.cyan;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  const step = len / (coils * 2);
  for (let i = 1; i < coils * 2; i += 1) {
    ctx.lineTo(step * i, i % 2 === 1 ? -9 : 9);
  }
  ctx.lineTo(len, 0);
  ctx.stroke();
  ctx.restore();
}

function drawRope(ctx, r) {
  const dx = r.b.x - r.a.x;
  const dy = r.b.y - r.a.y;
  const len = Math.hypot(dx, dy) || 1;
  const slack = Math.max(0, r.maxLen - len);
  const mx = (r.a.x + r.b.x) / 2;
  const my = (r.a.y + r.b.y) / 2 + Math.min(60, slack * 0.6);
  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(r.a.x, r.a.y);
  ctx.quadraticCurveTo(mx, my, r.b.x, r.b.y);
  ctx.stroke();
}

function drawBall(ctx, p, time) {
  const gradient = ctx.createRadialGradient(p.x - p.radius * 0.35, p.y - p.radius * 0.4, p.radius * 0.1, p.x, p.y, p.radius);
  if (p.kind === 'marble') {
    gradient.addColorStop(0, '#ffe1a1');
    gradient.addColorStop(0.55, PALETTE.marble);
    gradient.addColorStop(1, '#b97a00');
  } else {
    gradient.addColorStop(0, '#ffffff');
    gradient.addColorStop(0.55, '#cfe3ef');
    gradient.addColorStop(1, '#7fa6bd');
  }
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(12,42,71,0.9)';
  ctx.lineWidth = 2;
  ctx.stroke();
  if (p.kind === 'wheel') {
    ctx.strokeStyle = 'rgba(12,42,71,0.8)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i += 1) {
      const a = p.angle + (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + Math.cos(a) * (p.radius - 3), p.y + Math.sin(a) * (p.radius - 3));
      ctx.stroke();
    }
    ctx.fillStyle = PALETTE.paperBottom;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  if (p.kind === 'marble') {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(p.x - p.radius * 0.35, p.y - p.radius * 0.4, p.radius * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
  void time;
}

function drawMagnet(ctx, m, time) {
  const pulse = 1 + Math.sin(time * 3) * 0.05;
  ctx.save();
  ctx.translate(m.x, m.y);
  ctx.scale(pulse, pulse);
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.red;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, 22, -Math.PI / 2, Math.PI / 2);
  ctx.fillStyle = '#3f8cff';
  ctx.fill();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 15px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', -9, 0);
  ctx.fillText('S', 9, 0);
  ctx.restore();
  ctx.strokeStyle = 'rgba(95,211,255,0.35)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.arc(m.x, m.y, m.range, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawBomb(ctx, bomb, time) {
  const p = bomb.point;
  const blink = bomb.fuse < 0.4 ? (Math.sin(time * 30) > 0 ? PALETTE.red : '#2b2b2b') : '#2b2b2b';
  ctx.fillStyle = blink;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = 2;
  const fx = p.x + p.radius * 0.7;
  const fy = p.y - p.radius * 0.7;
  ctx.beginPath();
  ctx.moveTo(fx, fy);
  ctx.quadraticCurveTo(fx + 6, fy - 8, fx + 2 + Math.sin(time * 20) * 3, fy - 12);
  ctx.stroke();
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath();
  ctx.arc(fx + 2 + Math.sin(time * 20) * 3, fy - 12, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawGoal(ctx, goal, delivered, time) {
  const ring = delivered ? PALETTE.green : PALETTE.amber;
  const pulse = delivered ? 0 : 1 + Math.sin(time * 2.5) * 0.06;
  ctx.save();
  ctx.translate(goal.x, goal.y);
  ctx.scale(pulse, pulse);
  ctx.strokeStyle = ring;
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 7]);
  ctx.beginPath();
  ctx.arc(0, 0, goal.r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  // The bell: dome, rim and clapper.
  ctx.fillStyle = delivered ? PALETTE.green : PALETTE.amber;
  ctx.beginPath();
  ctx.moveTo(-16, 6);
  ctx.quadraticCurveTo(-16, -18, 0, -18);
  ctx.quadraticCurveTo(16, -18, 16, 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(-20, 6, 40, 5);
  ctx.beginPath();
  ctx.arc(0, 15, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = ring;
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('BELL', goal.x, goal.y - goal.r - 10);
}

function drawGhost(ctx, drag) {
  if (!drag) return;
  ctx.save();
  ctx.strokeStyle = PALETTE.cyan;
  ctx.fillStyle = 'rgba(95,211,255,0.15)';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 5]);
  if (drag.tool === 'beam' || drag.tool === 'ramp') {
    ctx.beginPath();
    ctx.moveTo(drag.x0, drag.y0);
    ctx.lineTo(drag.x, drag.y);
    ctx.stroke();
    const len = Math.hypot(drag.x - drag.x0, drag.y - drag.y0);
    if (len > 4) {
      ctx.setLineDash([]);
      ctx.font = 'bold 12px monospace';
      ctx.fillStyle = PALETTE.cyan;
      ctx.textAlign = 'left';
      ctx.fillText(`${Math.round(len)} px`, (drag.x0 + drag.x) / 2 + 8, (drag.y0 + drag.y) / 2 - 8);
    }
  } else if (drag.tool === 'spring' || drag.tool === 'rope') {
    ctx.beginPath();
    ctx.moveTo(drag.x0, drag.y0);
    ctx.lineTo(drag.x, drag.y);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  if (drag.snapped) {
    ctx.beginPath();
    ctx.arc(drag.x, drag.y, 9, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawDeliveredStamp(ctx, time) {
  const wobble = Math.sin(time * 2) * 0.02;
  ctx.save();
  ctx.translate(WORLD.width / 2, 150);
  ctx.rotate(-0.06 + wobble);
  ctx.strokeStyle = PALETTE.green;
  ctx.fillStyle = PALETTE.green;
  ctx.lineWidth = 4;
  ctx.strokeRect(-190, -34, 380, 68);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-182, -26, 364, 52);
  ctx.font = 'bold 44px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('DELIVERED!', 0, 2);
  ctx.restore();
}

/** Draw one frame of the world. `view` carries goal, drag ghost, particles and flags. */
export function drawWorld(ctx, world, view, time) {
  drawGrid(ctx);
  for (const s of world.statics) drawStatic(ctx, s);
  for (const r of world.ropes) drawRope(ctx, r);
  for (const s of world.springs) drawSpring(ctx, s);
  for (const s of world.sticks) drawStick(ctx, s);
  for (const m of world.magnets) drawMagnet(ctx, m, time);
  for (const p of world.points) {
    if (p.radius > 3) drawBall(ctx, p, time);
  }
  for (const b of world.bombs) drawBomb(ctx, b, time);
  if (view.goal) drawGoal(ctx, view.goal, view.delivered, time);
  drawGhost(ctx, view.drag);
  view.particles.draw(ctx);
  if (view.delivered) drawDeliveredStamp(ctx, time);
}
