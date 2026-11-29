// RUBE DRAFT — part factories. Each tool in the toolbar builds one of these:
// a beam, a fixed ramp, a ball, a domino, a seesaw, a spring, a rope, a wheel,
// a magnet or a bomb. A part is a bundle of points and links sharing one
// partId, so the eraser can remove it whole.

import { BREAK_STRAIN } from './config.js';
import {
  BombCharge,
  MagnetField,
  RopeLink,
  SpringLink,
  StaticSegment,
  StickLink,
  VerletPoint,
  freshPartId,
} from './physics.js';

function addBeamPoints(world, x1, y1, x2, y2, partId, options) {
  const a = world.addPoint(new VerletPoint(x1, y1, { partId, radius: 2 }));
  const b = world.addPoint(new VerletPoint(x2, y2, { partId, radius: 2 }));
  world.addStick(new StickLink(a, b, {
    partId,
    thick: options.thick ?? 10,
    breakStrain: options.breakStrain ?? BREAK_STRAIN.beam,
    kind: options.kind ?? 'beam',
  }));
  return { a, b };
}

/** Drag to lay a beam: two joints joined by a stick that snaps under strain. */
export function placeBeam(world, x1, y1, x2, y2) {
  const partId = freshPartId();
  if (Math.hypot(x2 - x1, y2 - y1) < 24) return null;
  addBeamPoints(world, x1, y1, x2, y2, partId, {});
  return partId;
}

/** Drag to lay a fixed ramp: a static angled plank the marble rolls down. */
export function placeRamp(world, x1, y1, x2, y2) {
  const partId = freshPartId();
  if (Math.hypot(x2 - x1, y2 - y1) < 24) return null;
  world.addStatic(new StaticSegment(x1, y1, x2, y2, { partId, thick: 10, kind: 'ramp' }));
  return partId;
}

/** Click to drop a steel ball. */
export function placeBall(world, x, y, radius = 14) {
  const partId = freshPartId();
  world.addPoint(new VerletPoint(x, y, { partId, radius, kind: 'ball' }));
  return partId;
}

/** The marble: the one ball the challenges ask the player to deliver. */
export function placeMarble(world, x, y) {
  const partId = freshPartId();
  const point = world.addPoint(new VerletPoint(x, y, { partId, radius: 15, kind: 'marble' }));
  world.marble = point;
  return partId;
}

/** Click to stand a domino: a tall thin stick that topples when nudged. */
export function placeDomino(world, x, y) {
  const partId = freshPartId();
  const { a } = addBeamPoints(world, x, y - 26, x, y, partId, { thick: 9, breakStrain: BREAK_STRAIN.domino, kind: 'domino' });
  a.dominoTip = true; // the tip is what strikes the bell in Domino Run
  return partId;
}

/** Click to place a seesaw: a beam pinned at its centre on a post. */
export function placeSeesaw(world, x, y) {
  const partId = freshPartId();
  const pivot = world.addPoint(new VerletPoint(x, y, { partId, pinned: true, radius: 4 }));
  const post = world.addPoint(new VerletPoint(x, y + 34, { partId, pinned: true, radius: 2 }));
  world.addStick(new StickLink(pivot, post, { partId, thick: 8, breakStrain: Infinity, kind: 'seesaw' }));
  const half = 64;
  const left = world.addPoint(new VerletPoint(x - half, y, { partId, radius: 2 }));
  const right = world.addPoint(new VerletPoint(x + half, y, { partId, radius: 2 }));
  world.addStick(new StickLink(left, pivot, { partId, thick: 9, breakStrain: BREAK_STRAIN.seesaw, kind: 'seesaw' }));
  world.addStick(new StickLink(pivot, right, { partId, thick: 9, breakStrain: BREAK_STRAIN.seesaw, kind: 'seesaw' }));
  world.addStick(new StickLink(left, right, { partId, thick: 9, breakStrain: BREAK_STRAIN.seesaw, kind: 'seesaw' }));
  return partId;
}

/** Drag between two joints to join them with a bouncy spring. */
export function placeSpring(world, x1, y1, x2, y2) {
  const partId = freshPartId();
  if (Math.hypot(x2 - x1, y2 - y1) < 20) return null;
  const a = world.addPoint(new VerletPoint(x1, y1, { partId, radius: 2 }));
  const b = world.addPoint(new VerletPoint(x2, y2, { partId, radius: 2 }));
  world.addSpring(new SpringLink(a, b, { partId }));
  return partId;
}

/** Drag between two joints to tie them with a rope that only pulls, never pushes. */
export function placeRope(world, x1, y1, x2, y2) {
  const partId = freshPartId();
  if (Math.hypot(x2 - x1, y2 - y1) < 20) return null;
  const a = world.addPoint(new VerletPoint(x1, y1, { partId, radius: 2 }));
  const b = world.addPoint(new VerletPoint(x2, y2, { partId, radius: 2 }));
  world.addRope(new RopeLink(a, b, { partId }));
  return partId;
}

/** Click to drop a wheel: a ball that rolls, with spokes that show the spin. */
export function placeWheel(world, x, y, radius = 24) {
  const partId = freshPartId();
  world.addPoint(new VerletPoint(x, y, { partId, radius, kind: 'wheel' }));
  return partId;
}

/** Click to place a magnet: it pulls balls and wheels toward it. */
export function placeMagnet(world, x, y) {
  const partId = freshPartId();
  world.addMagnet(new MagnetField(x, y, { partId }));
  return partId;
}

/** Click to plant a bomb: it blows after a one-second fuse. */
export function placeBomb(world, x, y) {
  const partId = freshPartId();
  const point = world.addPoint(new VerletPoint(x, y, { partId, radius: 8, kind: 'ball' }));
  world.addBomb(new BombCharge(point, { partId, fuse: 1.0 }));
  return partId;
}
