# RUBE DRAFT — Blueprint Chain-Reaction Physics Sandbox

[![make.fun](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/rwnliwan/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/rwnliwan/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)

A physics sandbox game for [make.fun's best physics sandbox game bounty](https://make.fun/c/best-physics-sandbox-game-20261129-0300). Build Rube Goldberg machines on blueprint paper — ramps, seesaws, dominoes, springs, ropes, wheels, magnets and bombs — and deliver the steel marble to the bell.

## Play

Open `game/index.html` in desktop Chrome (or serve `game/` with any static server). No build step, no network requests: every script is a file under `game/`.

- **Build first, then press Space or Play** to run the machine.
- Drag to lay beams, ramps, springs and ropes — endpoints snap to joints.
- Click to place balls, dominoes, seesaws, wheels, magnets and bombs. Grab drags parts around; the eraser removes them.
- Beams snap under strain (white → amber → red); a fast wrecking ball smashes sticks outright.
- Four modes: three challenges (First Delivery, The Gap, Domino Run) plus a free Sandbox. Deliver the marble to the bell to earn up to three stars.

## How it works

A custom verlet physics engine written from scratch in plain JavaScript — no vendored libraries:

- `game/src/physics.js` — verlet points, distance sticks, springs, ropes, static segments, magnets, bombs, mass-aware collisions, strain and impact breaking.
- `game/src/parts.js` — one factory per tool in the toolbar.
- `game/src/levels.js` — challenge geometry and the staged screenshot scenes.
- `game/src/input.js` — mouse and keyboard, drag-to-build with joint snapping.
- `game/src/render.js` — the blueprint renderer (navy paper, grid, ink parts, stress colours, sparks, smoke, confetti).
- `game/src/sound.js` — synthesized WebAudio effects, no audio files.
- `game/src/shots.js` — the deterministic `?shot=1..4` scenes the screenshots were taken from.
- `game/src/main.js` — the game loop, goals, stars and HUD.
- `game/src/config.js`, `game/src/random.js` — shared constants and seeded randomness.

Screenshots in `screenshots/` are real renders of the game's own code in a browser: (1) a delivery machine in motion, (2) a truss tower mid-collapse under a wrecking ball, (3) build mode with a beam mid-drag, (4) the delivered marble with the bell and confetti.

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with `buildDossier` from `vendor/makefun-game.ts`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed. Entry for the make.fun competition `best-physics-sandbox-game-20261129-0300`.
