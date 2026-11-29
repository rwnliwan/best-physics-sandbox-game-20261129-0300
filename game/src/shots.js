// RUBE DRAFT — the screenshot scenes behind ?shot=1..4. Each one stages a real
// machine from the same parts the player uses, steps the physics forward a
// fixed number of seconds at 60 Hz, and leaves the frame exactly where a
// short game really is. Same seed, same frame, every run.

import { SHOT_SECONDS } from './config.js';
import { SHOT_SCENES } from './levels.js';
import { mulberry32 } from './random.js';

const STEP = 1 / 60;

/**
 * Stage scene `shot` into `world` and step it forward. `hooks` lets the game
 * react (confetti, bell) exactly as live play would. Returns the staged
 * details the game needs to render the frame: the seeded random source, the
 * ghost drag for the build shot, and whether the scene ends delivered.
 */
export function runShotScene(shot, world, hooks) {
  const random = mulberry32(1000 + shot * 77);
  SHOT_SCENES[shot](world);
  if (shot === 2) {
    // Give the wrecking ball a push toward the tower before the steps run.
    const wreckingBall = world.points.find((p) => p.kind === 'ball' && p.radius === 32);
    if (wreckingBall) wreckingBall.px = wreckingBall.x - 5;
  }
  const seconds = SHOT_SECONDS[shot] ?? 0;
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i += 1) {
    world.step(STEP);
    hooks.onStep?.(world, random);
  }
  let ghost = null;
  if (shot === 3) {
    // The build shot shows a beam mid-drag, snapped to a joint.
    ghost = { tool: 'beam', x0: 520, y0: 300, x: 760, y: 400, snapped: true };
  }
  const delivered = hooks.checkGoal?.(world) ?? false;
  if (shot === 4 || delivered) {
    hooks.onDelivered?.(world, random);
  }
  return { seconds, steps, ghost, delivered, random };
}
