// RUBE DRAFT — level geometry and staged scenes. Each challenge is a floor plan
// of static segments, a marble start and a bell (the goal). The screenshot
// scenes reuse the same geometry and build real machines out of the same parts
// the player places, so every shot is the game itself, mid-play.

import { placeBall, placeBeam, placeDomino, placeMarble, placeRamp, placeSeesaw, placeSpring, placeWheel } from './parts.js';
import { RopeLink, StaticSegment, StickLink, VerletPoint, freshPartId } from './physics.js';

/**
 * A triangulated truss tower: grid nodes shared by horizontal, vertical and
 * diagonal sticks, so the tower stands on its own — until the wrecking ball
 * hits it. Each row leans a little further, so the tower is already falling
 * when the shot is taken.
 */
function placeTrussTower(world, baseX, baseY, cols, rows, cellX, cellY, leanPerRow) {
  const partId = freshPartId();
  const nodes = [];
  for (let row = 0; row < rows; row += 1) {
    nodes[row] = [];
    for (let col = 0; col < cols; col += 1) {
      const x = baseX + col * cellX + row * leanPerRow;
      const y = baseY - row * cellY;
      nodes[row][col] = world.addPoint(new VerletPoint(x, y, { partId, radius: 2 }));
    }
  }
  const stick = (a, b) => world.addStick(new StickLink(a, b, {
    // Truss sticks are weaker than a player's beams: the wrecking ball snaps
    // them on impact, so the tower crumples instead of bouncing the ball off.
    partId, thick: 10, breakStrain: 0.07, kind: 'beam',
  }));
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      if (col + 1 < cols) stick(nodes[row][col], nodes[row][col + 1]);
      if (row + 1 < rows) stick(nodes[row][col], nodes[row + 1][col]);
      if (row + 1 < rows && col + 1 < cols) stick(nodes[row][col], nodes[row + 1][col + 1]);
      if (row + 1 < rows && col > 0) stick(nodes[row][col], nodes[row + 1][col - 1]);
    }
  }
  return partId;
}

function floor(world, x1, x2, y = 690) {
  world.addStatic(new StaticSegment(x1, y, x2, y, { thick: 12 }));
}

function ledge(world, x1, x2, y) {
  world.addStatic(new StaticSegment(x1, y, x2, y, { thick: 10 }));
}

export const LEVEL_GEOMETRY = {
  'first-delivery': {
    build(world) {
      floor(world, 0, 1280);
      // Marble shelf, top left: sloped gently down to the right, so the marble
      // rolls off on its own once the player runs the machine.
      world.addStatic(new StaticSegment(40, 140, 270, 168, { thick: 10 }));
      ledge(world, 520, 790, 380); // mid ledge
      ledge(world, 880, 1130, 520); // low ledge
    },
    marbleStart: { x: 140, y: 135 },
    goal: { x: 1150, y: 640, r: 38 },
  },
  'the-gap': {
    build(world) {
      floor(world, 0, 520);
      floor(world, 760, 1280);
      world.addStatic(new StaticSegment(640, 690, 640, 560, { thick: 12 })); // mid-pit pillar
      ledge(world, 820, 1000, 430); // high ledge on the far side
    },
    marbleStart: { x: 120, y: 640 },
    goal: { x: 1150, y: 640, r: 38 },
  },
  'domino-run': {
    build(world) {
      floor(world, 0, 1280);
      world.addStatic(new StaticSegment(40, 300, 250, 430, { thick: 10 })); // starter ramp
      ledge(world, 1080, 1230, 560); // bell shelf, far right
    },
    marbleStart: { x: 90, y: 255 },
    goal: { x: 1150, y: 640, r: 38 },
  },
  sandbox: {
    build(world) {
      floor(world, 0, 1280);
      ledge(world, 90, 330, 240);
      ledge(world, 950, 1200, 300);
    },
    marbleStart: { x: 140, y: 200 },
    goal: { x: 1150, y: 640, r: 38 },
  },
};

/** The starter parts a level opens with (before the player builds anything). */
export function loadLevelStart(world, levelId) {
  if (levelId === 'domino-run') {
    placeDomino(world, 320, 684);
    placeDomino(world, 360, 684);
  }
  if (levelId === 'sandbox') {
    // A small tower of beams and a couple of balls, so the yard is alive at once.
    placeBeam(world, 500, 660, 640, 660);
    placeBeam(world, 520, 660, 520, 560);
    placeBeam(world, 620, 660, 620, 560);
    placeBeam(world, 520, 560, 620, 560);
    placeBall(world, 570, 520, 14);
    placeBall(world, 700, 650, 18);
  }
}

/**
 * The four staged screenshot scenes. Each builds a real machine from the same
 * parts the player uses, then the caller steps the physics forward a fixed
 * number of seconds, so the frame is a genuine moment of play.
 */
export const SHOT_SCENES = {
  // 1 — cover: a full delivery machine in motion on level 1.
  1(world) {
    LEVEL_GEOMETRY['first-delivery'].build(world);
    placeMarble(world, 140, 112);
    // Ramp off the shelf, beam bridge either side of the seesaw, domino row.
    placeRamp(world, 270, 168, 500, 370);
    placeBeam(world, 500, 372, 580, 372);
    placeSeesaw(world, 650, 372);
    placeBeam(world, 720, 372, 790, 372);
    placeRamp(world, 790, 380, 880, 515);
    placeRamp(world, 880, 520, 1120, 520);
    placeDomino(world, 950, 514);
    placeDomino(world, 990, 514);
    placeDomino(world, 1030, 514);
    placeBall(world, 600, 300, 13);
    placeBall(world, 1080, 470, 13);
    placeWheel(world, 350, 640, 22);
  },
  // 2 — a beam tower mid-collapse under a wrecking ball.
  2(world) {
    LEVEL_GEOMETRY.sandbox.build(world);
    // A tall triangulated truss tower, leaning right, already falling.
    placeTrussTower(world, 480, 660, 3, 4, 90, 105, 20);
    placeBall(world, 655, 300, 13);
    // Wrecking ball: a ceiling mount at mid height, a heavy ball hanging
    // below it on a rope, kicked right so its arc smashes into the tower's
    // left face at mid height — with the lean, not against it.
    world.addStatic(new StaticSegment(270, 350, 330, 350, { thick: 8 }));
    const anchor = world.addPoint(new VerletPoint(300, 350, { pinned: true, radius: 2 }));
    const wreckingBall = world.addPoint(new VerletPoint(300, 610, { radius: 32, kind: 'ball' }));
    world.addRope(new RopeLink(anchor, wreckingBall, { maxLen: 260 }));
  },
  // 3 — build mode: a half-built seesaw machine, ghost beam mid-drag.
  3(world) {
    LEVEL_GEOMETRY['first-delivery'].build(world);
    placeMarble(world, 140, 112);
    placeRamp(world, 270, 168, 500, 370);
    placeSeesaw(world, 650, 372);
    placeDomino(world, 950, 514);
    placeDomino(world, 990, 514);
    placeBall(world, 600, 300, 13);
    placeSpring(world, 520, 380, 520, 300);
  },
  // 4 — the delivery: marble in the bell, confetti in the air.
  4(world) {
    LEVEL_GEOMETRY['first-delivery'].build(world);
    placeMarble(world, 1150, 640);
    placeRamp(world, 270, 168, 500, 370);
    placeBeam(world, 500, 372, 580, 372);
    placeSeesaw(world, 650, 372);
    placeBeam(world, 720, 372, 790, 372);
    placeDomino(world, 950, 514);
    placeDomino(world, 990, 514);
    placeBall(world, 1080, 470, 13);
    placeWheel(world, 350, 640, 22);
  },
};
