// RUBE DRAFT — the game itself: state, the fixed-step loop, level loading, the
// goal check, the toolbar and the HUD. Wires the physics, the parts, the
// input and the renderer together; owns no physics of its own.

import { LEVELS, TOOL_DEFS, WORLD } from './config.js';
import { InputController } from './input.js';
import { LEVEL_GEOMETRY, loadLevelStart } from './levels.js';
import {
  placeBall,
  placeBeam,
  placeBomb,
  placeDomino,
  placeMagnet,
  placeMarble,
  placeRamp,
  placeRope,
  placeSeesaw,
  placeSpring,
  placeWheel,
} from './parts.js';
import { VerletWorld } from './physics.js';
import { ParticleField, drawWorld } from './render.js';
import { runShotScene } from './shots.js';
import { SoundBank } from './sound.js';
import { mulberry32 } from './random.js';

const STEP = 1 / 60;

class RubeDraftGame {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.world = new VerletWorld(WORLD.width, WORLD.height);
    this.particles = new ParticleField();
    this.sounds = new SoundBank();
    this.random = mulberry32(20261129);
    this.levelId = 'first-delivery';
    this.tool = 'grab';
    this.paused = false;
    this.delivered = false;
    this.partsUsed = 0;
    this.elapsed = 0;
    this.time = 0;
    this.lastThudAt = 0;
    this.errors = [];
    this.input = new InputController(canvas, this);
    this.attachWorldEvents();
  }

  attachWorldEvents() {
    this.world.events.onBreak = (x, y) => {
      this.particles.spawnSparks(x, y, this.random);
      this.sounds.snap();
    };
    this.world.events.onExplode = (x, y) => {
      this.particles.spawnSmoke(x, y, this.random);
      this.sounds.boom();
    };
    this.world.events.onThud = (x, y, strength) => {
      const now = performance.now();
      if (now - this.lastThudAt > 160) {
        this.lastThudAt = now;
        this.sounds.thud(strength);
      }
    };
  }

  // ---- levels ----

  loadLevel(levelId) {
    this.levelId = levelId;
    this.world = new VerletWorld(WORLD.width, WORLD.height);
    this.attachWorldEvents();
    this.particles = new ParticleField();
    const geometry = LEVEL_GEOMETRY[levelId];
    geometry.build(this.world);
    placeMarble(this.world, geometry.marbleStart.x, geometry.marbleStart.y);
    loadLevelStart(this.world, levelId);
    this.goal = geometry.goal;
    this.delivered = false;
    this.partsUsed = 0;
    this.elapsed = 0;
    // A level opens paused: the player builds first, then runs the machine.
    this.paused = true;
    this.updateHud();
  }

  resetLevel() {
    this.loadLevel(this.levelId);
  }

  clearParts() {
    // Remove everything the player built; keep the level geometry and marble.
    // (Level geometry holds no pinned points, so only the marble survives.)
    const keptPoints = this.world.points.filter((p) => p.kind === 'marble');
    const keptPointSet = new Set(keptPoints);
    this.world.points = keptPoints;
    this.world.sticks = this.world.sticks.filter((s) => keptPointSet.has(s.a) && keptPointSet.has(s.b));
    this.world.springs = this.world.springs.filter((s) => keptPointSet.has(s.a) && keptPointSet.has(s.b));
    this.world.ropes = this.world.ropes.filter((r) => keptPointSet.has(r.a) && keptPointSet.has(r.b));
    this.world.magnets = [];
    this.world.bombs = [];
    this.delivered = false;
    this.partsUsed = 0;
    this.elapsed = 0;
    this.updateHud();
  }

  // ---- input handlers (called by InputController) ----

  currentTool() {
    return this.tool;
  }

  setTool(toolId) {
    this.tool = toolId;
    this.input.cancelDrag();
    document.querySelectorAll('#toolbar button').forEach((button) => {
      button.classList.toggle('active', button.dataset.tool === toolId);
    });
    this.updateHud();
  }

  nearestJoint(x, y, maxDist) {
    let best = null;
    let bestDist = maxDist;
    for (const p of this.world.points) {
      if (p.pinned) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return best;
  }

  moveGrabbed(point, x, y) {
    // The grabbed joint follows the mouse with a soft pull, so heavy parts lag.
    point.x += (x - point.x) * 0.45;
    point.y += (y - point.y) * 0.45;
    point.px = point.x;
    point.py = point.y;
  }

  eraseAt(x, y) {
    const partId = this.world.nearestPart(x, y, 34);
    if (partId) {
      this.world.removePart(partId);
      this.partsUsed = Math.max(0, this.partsUsed - 1);
      this.updateHud();
    }
  }

  clickPlace(tool, x, y) {
    this.sounds.unlock();
    let placed = null;
    if (tool === 'ball') placed = placeBall(this.world, x, y);
    else if (tool === 'domino') placed = placeDomino(this.world, x, y);
    else if (tool === 'seesaw') placed = placeSeesaw(this.world, x, y);
    else if (tool === 'wheel') placed = placeWheel(this.world, x, y);
    else if (tool === 'magnet') placed = placeMagnet(this.world, x, y);
    else if (tool === 'bomb') placed = placeBomb(this.world, x, y);
    if (placed !== null) {
      this.partsUsed += 1;
      this.sounds.place();
      this.updateHud();
    }
  }

  dragPlace(tool, x0, y0, x1, y1) {
    this.sounds.unlock();
    let placed = null;
    if (tool === 'beam') placed = placeBeam(this.world, x0, y0, x1, y1);
    else if (tool === 'ramp') placed = placeRamp(this.world, x0, y0, x1, y1);
    else if (tool === 'spring') placed = placeSpring(this.world, x0, y0, x1, y1);
    else if (tool === 'rope') placed = placeRope(this.world, x0, y0, x1, y1);
    if (placed !== null) {
      this.partsUsed += 1;
      this.sounds.place();
      this.updateHud();
    }
  }

  togglePause() {
    this.paused = !this.paused;
    this.updateHud();
  }

  toggleSound() {
    this.sounds.enabled = !this.sounds.enabled;
    this.updateHud();
  }

  // ---- goals ----

  goalReached() {
    if (!this.goal) return false;
    for (const p of this.world.points) {
      if (p.pinned) continue;
      const isScorer = p.kind === 'ball' || p.kind === 'marble' || p.dominoTip;
      if (!isScorer) continue;
      if (Math.hypot(p.x - this.goal.x, p.y - this.goal.y) < this.goal.r) return true;
    }
    return false;
  }

  deliver() {
    if (this.delivered) return;
    this.delivered = true;
    this.sounds.bell();
    this.particles.spawnConfetti(this.goal.x, this.goal.y - 20, this.random);
    this.updateHud();
  }

  starsEarned() {
    const level = LEVELS.find((l) => l.id === this.levelId);
    if (!level || level.parParts === 0) return 3;
    if (this.partsUsed <= level.parParts) return 3;
    if (this.partsUsed <= level.parParts + 4) return 2;
    return 1;
  }

  // ---- HUD ----

  updateHud() {
    const level = LEVELS.find((l) => l.id === this.levelId);
    const levelName = document.getElementById('level-name');
    if (levelName) levelName.textContent = level ? level.name : '';
    const objective = document.getElementById('objective');
    if (objective) objective.textContent = level ? level.objective : '';
    const status = document.getElementById('status');
    if (status) {
      const tool = TOOL_DEFS.find((t) => t.id === this.tool);
      const parts = `Parts ${this.partsUsed}`;
      const clock = `Time ${this.elapsed.toFixed(1)}s`;
      const sound = this.sounds.enabled ? 'Sound on' : 'Sound off';
      const pause = this.paused ? ' · Paused' : '';
      const stars = this.delivered ? ` · ${'★'.repeat(this.starsEarned())}${'☆'.repeat(3 - this.starsEarned())} Delivered!` : '';
      status.textContent = `${tool ? tool.label : ''} — ${tool ? tool.hint : ''} · ${parts} · ${clock} · ${sound}${pause}${stars}`;
    }
    const pauseButton = document.getElementById('pause-button');
    if (pauseButton) pauseButton.textContent = this.paused ? '▶ Play' : '⏸ Pause';
    const soundButton = document.getElementById('sound-button');
    if (soundButton) soundButton.textContent = this.sounds.enabled ? '🔊 Sound' : '🔇 Muted';
    document.querySelectorAll('#levels button').forEach((button) => {
      button.classList.toggle('active', button.dataset.level === this.levelId);
    });
  }

  buildToolbar() {
    const toolbar = document.getElementById('toolbar');
    for (const tool of TOOL_DEFS) {
      const button = document.createElement('button');
      button.dataset.tool = tool.id;
      button.title = `${tool.label} — ${tool.hint}`;
      button.innerHTML = `<span class="key">${tool.key}</span> ${tool.label}`;
      button.addEventListener('click', () => this.setTool(tool.id));
      toolbar.appendChild(button);
    }
    const levels = document.getElementById('levels');
    for (const level of LEVELS) {
      const button = document.createElement('button');
      button.dataset.level = level.id;
      button.textContent = level.name;
      button.addEventListener('click', () => this.loadLevel(level.id));
      levels.appendChild(button);
    }
    document.getElementById('pause-button').addEventListener('click', () => this.togglePause());
    document.getElementById('reset-button').addEventListener('click', () => this.resetLevel());
    document.getElementById('clear-button').addEventListener('click', () => this.clearParts());
    document.getElementById('sound-button').addEventListener('click', () => this.toggleSound());
  }

  // ---- loop ----

  frame(now) {
    const dt = Math.min(0.05, (now - this.lastFrame) / 1000 || STEP);
    this.lastFrame = now;
    if (!this.paused) {
      this.accumulator += dt;
      let steps = 0;
      while (this.accumulator >= STEP && steps < 5) {
        this.world.step(STEP);
        this.particles.update(STEP);
        this.time += STEP;
        if (!this.delivered) this.elapsed += STEP;
        this.accumulator -= STEP;
        steps += 1;
      }
      if (this.goalReached()) this.deliver();
    }
    drawWorld(this.ctx, this.world, {
      goal: this.goal,
      delivered: this.delivered,
      drag: this.input.drag,
      particles: this.particles,
    }, this.time);
    this.writeDiagnostics();
    requestAnimationFrame((t) => this.frame(t));
  }

  writeDiagnostics() {
    const diag = document.getElementById('diag');
    if (!diag) return;
    diag.textContent = JSON.stringify({
      points: this.world.points.length,
      sticks: this.world.sticks.length,
      balls: this.world.points.filter((p) => p.radius > 3).length,
      broken: this.world.brokenCount,
      delivered: this.delivered,
      errors: this.errors,
    });
  }

  // ---- screenshot mode ----

  runShot(shot) {
    const names = { 1: 'first-delivery', 2: 'sandbox', 3: 'first-delivery', 4: 'first-delivery' };
    this.levelId = names[shot] || 'first-delivery';
    this.world = new VerletWorld(WORLD.width, WORLD.height);
    this.attachWorldEvents();
    this.particles = new ParticleField();
    const geometry = LEVEL_GEOMETRY[this.levelId];
    this.goal = geometry.goal;
    this.delivered = false;
    this.partsUsed = 0;
    this.elapsed = 0;
    if (shot === 3) this.setTool('beam');
    const result = runShotScene(shot, this.world, {
      onStep: () => {},
      checkGoal: () => this.goalReached(),
      onDelivered: () => {
        this.delivered = true;
        this.particles.spawnConfetti(this.goal.x, this.goal.y - 20, this.random);
      },
    });
    if (shot === 3) this.partsUsed = 7;
    if (shot === 1) this.partsUsed = 9;
    if (shot === 4) this.partsUsed = 7;
    this.time = result.seconds;
    this.elapsed = result.seconds;
    this.particles.update(0.15);
    drawWorld(this.ctx, this.world, {
      goal: this.goal,
      delivered: this.delivered,
      drag: result.ghost,
      particles: this.particles,
    }, this.time);
    this.updateHud();
    this.writeDiagnostics();
    document.title = `RUBE DRAFT shot ${shot} ready — ${result.steps} steps`;
  }

  start() {
    this.buildToolbar();
    this.input.attach();
    this.setTool('grab');
    const params = new URLSearchParams(window.location.search);
    const shot = Number(params.get('shot') || 0);
    if (shot >= 1 && shot <= 4) {
      this.runShot(shot);
      return;
    }
    this.loadLevel(this.levelId);
    this.lastFrame = performance.now();
    this.accumulator = 0;
    requestAnimationFrame((t) => this.frame(t));
  }
}

window.addEventListener('error', (event) => {
  const game = window.__rubeGame;
  if (game) game.errors.push(String(event.message || event.error));
});

const canvas = document.getElementById('game');
const game = new RubeDraftGame(canvas);
window.__rubeGame = game;
game.start();
