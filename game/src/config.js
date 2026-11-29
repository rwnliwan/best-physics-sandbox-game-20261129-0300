// RUBE DRAFT — shared constants: world size, physics tuning, blueprint palette,
// tool definitions and the challenge list. One job: the numbers every other
// module agrees on, so tuning means editing this file only.

export const WORLD = {
  width: 1280,
  height: 720,
  gravity: 1500, // px / s^2, Earth-like at this scale
  airDrag: 0.999,
  substeps: 3,
  constraintPasses: 9,
};

export const PALETTE = {
  paperTop: '#16406b',
  paperBottom: '#0c2a47',
  gridMinor: 'rgba(255,255,255,0.055)',
  gridMajor: 'rgba(255,255,255,0.13)',
  ink: '#eef6fb', // blueprint white
  inkDim: '#9fc3d8',
  cyan: '#5fd3ff',
  amber: '#ffb020',
  red: '#ff5252',
  green: '#5fe08a',
  marble: '#ffb020',
  wood: '#e8f1f8',
};

// A stick snaps when its stretch passes this fraction of its rest length.
export const BREAK_STRAIN = {
  beam: 0.16,
  domino: 0.3,
  seesaw: 0.2,
  rope: Infinity, // ropes never snap, they only go slack
  spring: Infinity,
};

export const TOOL_DEFS = [
  { id: 'grab', label: 'Grab', key: '1', hint: 'Drag parts around' },
  { id: 'beam', label: 'Beam', key: '2', hint: 'Drag to lay a beam' },
  { id: 'ramp', label: 'Ramp', key: '3', hint: 'Drag to lay a fixed ramp' },
  { id: 'ball', label: 'Ball', key: '4', hint: 'Click to drop a steel ball' },
  { id: 'domino', label: 'Domino', key: '5', hint: 'Click to stand a domino' },
  { id: 'seesaw', label: 'Seesaw', key: '6', hint: 'Click to place a seesaw' },
  { id: 'spring', label: 'Spring', key: '7', hint: 'Drag between two points' },
  { id: 'rope', label: 'Rope', key: '8', hint: 'Drag between two points' },
  { id: 'wheel', label: 'Wheel', key: '9', hint: 'Click to drop a wheel' },
  { id: 'magnet', label: 'Magnet', key: '0', hint: 'Click to place a magnet' },
  { id: 'bomb', label: 'Bomb', key: 'B', hint: 'Click to plant, it blows in 1s' },
  { id: 'eraser', label: 'Eraser', key: 'X', hint: 'Click a part to remove it' },
];

export const LEVELS = [
  {
    id: 'first-delivery',
    name: '1 · First Delivery',
    objective: 'Guide the marble into the bell. Build ramps and beams — the marble rolls where you point it.',
    parParts: 6,
  },
  {
    id: 'the-gap',
    name: '2 · The Gap',
    objective: 'The bell is across a pit. Bridge it with beams, or seesaw the marble over.',
    parParts: 8,
  },
  {
    id: 'domino-run',
    name: '3 · Domino Run',
    objective: 'Topple the chain so the last domino strikes the bell. One push, no hands after.',
    parParts: 10,
  },
  {
    id: 'sandbox',
    name: 'Sandbox',
    objective: 'Free play. Build towers, machines, chaos — then knock it all down.',
    parParts: 0,
  },
];

export const SHOT_SECONDS = { 1: 3.6, 2: 2.2, 3: 0, 4: 3.4 };
