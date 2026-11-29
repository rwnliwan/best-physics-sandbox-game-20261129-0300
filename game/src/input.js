// RUBE DRAFT — keyboard and mouse input. Converts screen coordinates to world
// coordinates, snaps drag endpoints to nearby joints (so beams join cleanly),
// and hands every gesture to the game as a plain action: startDrag, moveDrag,
// endDrag, click, grab, releaseGrab, or a key command.

import { TOOL_DEFS } from './config.js';

const SNAP_RADIUS = 20;
const GRAB_RADIUS = 28;

export class InputController {
  constructor(canvas, handlers) {
    this.canvas = canvas;
    this.handlers = handlers;
    this.mouse = { x: 0, y: 0, inside: false };
    this.drag = null; // { tool, x0, y0, x, y, snapped }
    this.grabbed = null;
    this.down = false;
  }

  attach() {
    const canvas = this.canvas;
    canvas.addEventListener('pointerdown', (event) => this.onPointerDown(event));
    canvas.addEventListener('pointermove', (event) => this.onPointerMove(event));
    canvas.addEventListener('pointerup', (event) => this.onPointerUp(event));
    canvas.addEventListener('pointerleave', () => {
      this.mouse.inside = false;
      this.cancelDrag();
    });
    window.addEventListener('keydown', (event) => this.onKeyDown(event));
    window.addEventListener('keyup', (event) => {
      if (event.key === ' ') event.preventDefault();
    });
  }

  toWorld(event) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * this.canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * this.canvas.height,
    };
  }

  snapPoint(x, y) {
    const point = this.handlers.nearestJoint(x, y, SNAP_RADIUS);
    return point ? { x: point.x, y: point.y, snapped: true } : { x, y, snapped: false };
  }

  onPointerDown(event) {
    event.preventDefault();
    const pos = this.toWorld(event);
    this.down = true;
    this.mouse = { x: pos.x, y: pos.y, inside: true };
    const tool = this.handlers.currentTool();
    if (tool === 'grab') {
      this.grabbed = this.handlers.nearestJoint(pos.x, pos.y, GRAB_RADIUS);
      return;
    }
    if (tool === 'eraser') {
      this.handlers.eraseAt(pos.x, pos.y);
      return;
    }
    if (tool === 'beam' || tool === 'ramp' || tool === 'spring' || tool === 'rope') {
      const start = this.snapPoint(pos.x, pos.y);
      this.drag = { tool, x0: start.x, y0: start.y, x: pos.x, y: pos.y, snapped: start.snapped };
      return;
    }
    // Click-to-place tools.
    this.handlers.clickPlace(tool, pos.x, pos.y);
  }

  onPointerMove(event) {
    const pos = this.toWorld(event);
    this.mouse = { x: pos.x, y: pos.y, inside: true };
    if (this.grabbed) {
      this.handlers.moveGrabbed(this.grabbed, pos.x, pos.y);
      return;
    }
    if (this.drag) {
      const end = this.snapPoint(pos.x, pos.y);
      this.drag.x = end.x;
      this.drag.y = end.y;
      this.drag.snapped = end.snapped;
    }
  }

  onPointerUp(event) {
    const pos = this.toWorld(event);
    this.down = false;
    if (this.grabbed) {
      this.grabbed = null;
      return;
    }
    if (this.drag) {
      const drag = this.drag;
      this.drag = null;
      if (Math.hypot(drag.x - drag.x0, drag.y - drag.y0) >= 20) {
        this.handlers.dragPlace(drag.tool, drag.x0, drag.y0, drag.x, drag.y);
      }
    }
  }

  cancelDrag() {
    this.drag = null;
    this.grabbed = null;
  }

  onKeyDown(event) {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    const tool = TOOL_DEFS.find((t) => t.key.toLowerCase() === key);
    if (tool) {
      this.handlers.setTool(tool.id);
      return;
    }
    if (event.key === ' ') {
      event.preventDefault();
      this.handlers.togglePause();
    } else if (key === 'r') {
      this.handlers.resetLevel();
    } else if (key === 'c') {
      this.handlers.clearParts();
    } else if (key === 'm') {
      this.handlers.toggleSound();
    } else if (key === 'escape') {
      this.handlers.setTool('grab');
    }
  }
}
