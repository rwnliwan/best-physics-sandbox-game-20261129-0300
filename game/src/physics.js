// RUBE DRAFT — the verlet physics engine. Points carry their own velocity as
// (position - previous position); sticks, springs and ropes are constraints
// solved by relaxation; circles are points with a radius that collide.
// No libraries: every line below is the game's own physics.

import { WORLD } from './config.js';

let nextPartId = 1;
export function freshPartId() {
  return nextPartId++;
}

export class VerletPoint {
  constructor(x, y, options = {}) {
    this.x = x;
    this.y = y;
    this.px = x;
    this.py = y;
    this.pinned = options.pinned ?? false;
    this.radius = options.radius ?? 2; // collision radius; 2 = a bare joint
    this.kind = options.kind ?? 'point'; // point | ball | marble | wheel
    this.partId = options.partId ?? 0;
    this.angle = options.angle ?? 0;
    this.spin = 0;
  }
}

export class StickLink {
  constructor(a, b, options = {}) {
    this.a = a;
    this.b = b;
    this.rest = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    this.stiffness = options.stiffness ?? 1;
    this.breakStrain = options.breakStrain ?? Infinity;
    this.thick = options.thick ?? 10;
    this.kind = options.kind ?? 'beam'; // beam | domino | seesaw
    this.partId = options.partId ?? 0;
  }
}

export class SpringLink {
  constructor(a, b, options = {}) {
    this.a = a;
    this.b = b;
    this.rest = options.rest ?? (Math.hypot(b.x - a.x, b.y - a.y) || 1);
    this.stiffness = options.stiffness ?? 0.12;
    this.kind = 'spring';
    this.partId = options.partId ?? 0;
  }
}

export class RopeLink {
  constructor(a, b, options = {}) {
    this.a = a;
    this.b = b;
    this.maxLen = options.maxLen ?? (Math.hypot(b.x - a.x, b.y - a.y) || 1);
    this.kind = 'rope';
    this.partId = options.partId ?? 0;
  }
}

export class StaticSegment {
  constructor(x1, y1, x2, y2, options = {}) {
    this.x1 = x1;
    this.y1 = y1;
    this.x2 = x2;
    this.y2 = y2;
    this.thick = options.thick ?? 10;
    this.kind = options.kind ?? 'static'; // static | ramp
    this.partId = options.partId ?? 0;
  }
}

export class MagnetField {
  constructor(x, y, options = {}) {
    this.x = x;
    this.y = y;
    this.range = options.range ?? 170;
    this.strength = options.strength ?? 2600;
    this.partId = options.partId ?? 0;
  }
}

export class BombCharge {
  constructor(point, options = {}) {
    this.point = point;
    this.fuse = options.fuse ?? 1.0;
    this.partId = options.partId ?? 0;
  }
}

export class VerletWorld {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.points = [];
    this.sticks = [];
    this.springs = [];
    this.ropes = [];
    this.statics = [];
    this.magnets = [];
    this.bombs = [];
    this.marble = null;
    this.brokenCount = 0;
    this.events = { onBreak: () => {}, onExplode: () => {}, onThud: () => {} };
  }

  addPoint(point) {
    this.points.push(point);
    return point;
  }

  addStick(stick) {
    this.sticks.push(stick);
    return stick;
  }

  addSpring(spring) {
    this.springs.push(spring);
    return spring;
  }

  addRope(rope) {
    this.ropes.push(rope);
    return rope;
  }

  addStatic(segment) {
    this.statics.push(segment);
    return segment;
  }

  addMagnet(magnet) {
    this.magnets.push(magnet);
    return magnet;
  }

  addBomb(bomb) {
    this.bombs.push(bomb);
    return bomb;
  }

  removePart(partId) {
    const keepPoint = (p) => p.partId !== partId;
    this.points = this.points.filter(keepPoint);
    this.sticks = this.sticks.filter((s) => s.partId !== partId);
    this.springs = this.springs.filter((s) => s.partId !== partId);
    this.ropes = this.ropes.filter((r) => r.partId !== partId);
    this.statics = this.statics.filter((s) => s.partId !== partId);
    this.magnets = this.magnets.filter((m) => m.partId !== partId);
    this.bombs = this.bombs.filter((b) => b.partId !== partId);
    if (this.marble && this.marble.partId === partId) this.marble = null;
  }

  /** The part whose geometry is nearest to (x, y), within maxDist, or null. */
  nearestPart(x, y, maxDist) {
    let best = null;
    let bestDist = maxDist;
    const consider = (partId, dist) => {
      if (dist < bestDist) {
        bestDist = dist;
        best = partId;
      }
    };
    for (const p of this.points) {
      if (p.partId) consider(p.partId, Math.hypot(p.x - x, p.y - y) - p.radius);
    }
    for (const s of this.statics) {
      if (s.partId) consider(s.partId, distanceToSegment(x, y, s.x1, s.y1, s.x2, s.y2) - s.thick / 2);
    }
    for (const m of this.magnets) {
      if (m.partId) consider(m.partId, Math.hypot(m.x - x, m.y - y) - 22);
    }
    return best;
  }

  step(dt) {
    const sub = WORLD.substeps;
    const h = dt / sub;
    for (let s = 0; s < sub; s += 1) {
      this.integratePoints(h);
      for (let i = 0; i < WORLD.constraintPasses; i += 1) {
        this.solveLinks();
        this.collidePoints();
        // Breaks are checked right after the first pass, while an impact's
        // stretch is still in the sticks: after the passes relax it, a hard
        // hit would leave no trace and nothing would ever snap.
        if (i === 0) this.checkBreaks();
      }
    }
    this.checkBreaks();
    this.tickBombs(dt);
  }

  integratePoints(h) {
    const g = WORLD.gravity * h * h;
    for (const p of this.points) {
      if (p.pinned) continue;
      let ax = 0;
      let ay = g;
      if (p.radius > 3) {
        // Balls and wheels feel the magnets; bare joints do not.
        for (const m of this.magnets) {
          const dx = m.x - p.x;
          const dy = m.y - p.y;
          const d = Math.hypot(dx, dy);
          if (d > 4 && d < m.range) {
            const pull = (m.strength * (1 - d / m.range) * h * h) / d;
            ax += dx * pull;
            ay += dy * pull;
          }
        }
      }
      const vx = (p.x - p.px) * WORLD.airDrag;
      const vy = (p.y - p.py) * WORLD.airDrag;
      p.px = p.x;
      p.py = p.y;
      p.x += vx + ax;
      p.y += vy + ay;
      // World bounds with a soft bounce.
      const r = p.radius;
      if (p.x < r) {
        p.x = r;
        p.px = p.x + (p.x - p.px) * 0.35;
      } else if (p.x > this.width - r) {
        p.x = this.width - r;
        p.px = p.x + (p.x - p.px) * 0.35;
      }
      if (p.y < r) {
        p.y = r;
        p.py = p.y + (p.y - p.py) * 0.35;
      } else if (p.y > this.height - r) {
        p.y = this.height - r;
        p.py = p.y + (p.y - p.py) * 0.35;
        if (Math.abs(p.y - p.py) > 6) this.events.onThud(p.x, p.y, Math.abs(p.y - p.py));
      }
      if (p.kind === 'wheel') {
        p.spin = (p.x - p.px) / Math.max(6, p.radius);
        p.angle += p.spin;
      }
    }
  }

  solveLinks() {
    for (const s of this.sticks) solveDistanceLink(s.a, s.b, s.rest, s.stiffness);
    for (const s of this.springs) solveDistanceLink(s.a, s.b, s.rest, s.stiffness);
    for (const r of this.ropes) {
      const d = Math.hypot(r.b.x - r.a.x, r.b.y - r.a.y);
      if (d > r.maxLen) solveDistanceLink(r.a, r.b, r.maxLen, 1);
    }
  }

  collidePoints() {
    // Balls and wheels against static segments.
    for (const p of this.points) {
      if (p.pinned || p.radius <= 3) continue;
      for (const s of this.statics) {
        const closest = closestOnSegment(p.x, p.y, s.x1, s.y1, s.x2, s.y2);
        const dx = p.x - closest.x;
        const dy = p.y - closest.y;
        const d = Math.hypot(dx, dy);
        const minDist = p.radius + s.thick / 2;
        if (d > 0.01 && d < minDist) {
          const push = (minDist - d) / d;
          p.x += dx * push;
          p.y += dy * push;
        }
      }
    }
    // Bare joints rest on statics too, so beams lie flat.
    for (const p of this.points) {
      if (p.pinned || p.radius > 3) continue;
      for (const s of this.statics) {
        const closest = closestOnSegment(p.x, p.y, s.x1, s.y1, s.x2, s.y2);
        const dx = p.x - closest.x;
        const dy = p.y - closest.y;
        const d = Math.hypot(dx, dy);
        const minDist = p.radius + s.thick / 2;
        if (d > 0.01 && d < minDist) {
          const push = (minDist - d) / d;
          p.x += dx * push;
          p.y += dy * push;
        }
      }
    }
    // Ball against ball.
    const balls = this.points.filter((p) => !p.pinned && p.radius > 3);
    for (let i = 0; i < balls.length; i += 1) {
      for (let j = i + 1; j < balls.length; j += 1) {
        const a = balls[i];
        const b = balls[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const minDist = a.radius + b.radius;
        if (d > 0.01 && d < minDist) {
          const push = (minDist - d) / d / 2;
          a.x -= dx * push;
          a.y -= dy * push;
          b.x += dx * push;
          b.y += dy * push;
        }
      }
    }
    // Balls against beam/domino/seesaw sticks (capsule collision). A ball's
    // mass grows with its radius, so a heavy wrecking ball shoves the joints
    // aside and snaps sticks, while a small ball mostly bounces off. A hard
    // hit — the ball buried deep into a stick — snaps it outright.
    const smashed = new Set();
    for (const p of balls) {
      const ballMass = p.radius / 2;
      for (const s of this.sticks) {
        const closest = closestOnSegment(p.x, p.y, s.a.x, s.a.y, s.b.x, s.b.y);
        const dx = p.x - closest.x;
        const dy = p.y - closest.y;
        const d = Math.hypot(dx, dy);
        const minDist = p.radius + s.thick / 2;
        if (d > 0.01 && d < minDist) {
          const overlap = minDist - d;
          // A fast ball buried into a stick smashes it outright: the overlap
          // alone never grows past one substep's advance, so the impact's
          // speed is what counts, not the depth.
          const ballSpeed = Math.hypot(p.x - p.px, p.y - p.py);
          if (overlap > 2 && ballSpeed > 3 && Number.isFinite(s.breakStrain)) smashed.add(s);
          const push = overlap / d;
          const nodeShare = ballMass / (ballMass + 1);
          const ballShare = 1 / (ballMass + 1);
          p.x += dx * push * ballShare;
          p.y += dy * push * ballShare;
          // The beam gives way under the ball, splitting the shove between
          // its two joints.
          const give = (push * nodeShare) / 2;
          if (!s.a.pinned) {
            s.a.x -= dx * give;
            s.a.y -= dy * give;
          }
          if (!s.b.pinned) {
            s.b.x -= dx * give;
            s.b.y -= dy * give;
          }
        }
      }
    }
    if (smashed.size > 0) {
      for (const s of smashed) {
        this.brokenCount += 1;
        this.events.onBreak((s.a.x + s.b.x) / 2, (s.a.y + s.b.y) / 2, s.kind);
      }
      this.sticks = this.sticks.filter((s) => !smashed.has(s));
    }
  }

  checkBreaks() {
    const survivors = [];
    for (const s of this.sticks) {
      if (!Number.isFinite(s.breakStrain)) {
        survivors.push(s);
        continue;
      }
      const len = Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y);
      const strain = Math.abs(len - s.rest) / s.rest;
      if (strain > s.breakStrain) {
        this.brokenCount += 1;
        this.events.onBreak((s.a.x + s.b.x) / 2, (s.a.y + s.b.y) / 2, s.kind);
      } else {
        survivors.push(s);
      }
    }
    this.sticks = survivors;
  }

  tickBombs(dt) {
    const remaining = [];
    for (const bomb of this.bombs) {
      bomb.fuse -= dt;
      if (bomb.fuse <= 0) {
        this.detonate(bomb.point.x, bomb.point.y);
      } else {
        remaining.push(bomb);
      }
    }
    this.bombs = remaining;
  }

  detonate(x, y) {
    const radius = 170;
    const power = 30;
    for (const p of this.points) {
      if (p.pinned) continue;
      const dx = p.x - x;
      const dy = p.y - y;
      const d = Math.hypot(dx, dy);
      if (d < radius && d > 1) {
        const kick = power * (1 - d / radius);
        p.x += (dx / d) * kick;
        p.y += (dy / d) * kick - 4;
      }
    }
    this.sticks = this.sticks.filter((s) => {
      const mx = (s.a.x + s.b.x) / 2;
      const my = (s.a.y + s.b.y) / 2;
      const near = Math.hypot(mx - x, my - y) < 110;
      if (near) {
        this.brokenCount += 1;
        this.events.onBreak(mx, my, s.kind);
      }
      return !near;
    });
    this.events.onExplode(x, y);
  }
}

function solveDistanceLink(a, b, rest, stiffness) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  if (d < 0.0001) return;
  const diff = ((d - rest) / d) * stiffness;
  const aWeight = a.pinned ? 0 : 1;
  const bWeight = b.pinned ? 0 : 1;
  const total = aWeight + bWeight;
  if (total === 0) return;
  const aShare = aWeight / total;
  const bShare = bWeight / total;
  a.x += dx * diff * aShare;
  a.y += dy * diff * aShare;
  b.x -= dx * diff * bShare;
  b.y -= dy * diff * bShare;
}

export function closestOnSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  let t = lenSq === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return { x: x1 + dx * t, y: y1 + dy * t };
}

export function distanceToSegment(px, py, x1, y1, x2, y2) {
  const c = closestOnSegment(px, py, x1, y1, x2, y2);
  return Math.hypot(px - c.x, py - c.y);
}
