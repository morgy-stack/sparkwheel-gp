// Keyboard and mouse: held keys become the kart's throttle, brake, steer, drift and item buttons;
// the mouse can steer (by horizontal position while the left button is up), drift (right button)
// and fire items (left click), and clicks menu buttons.
import { VIEW } from './config.js';

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set();
    this.mouse = { x: 0, y: 0, left: false, right: false, clicked: false, moved: 0, steerMode: false };
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!this.keys.has(e.code)) this.pressed.add(e.code);
      this.keys.add(e.code);
      if (e.code.startsWith('Arrow') || 'KeyAKeyD'.includes(e.code)) this.mouse.steerMode = false;
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
    const toCanvas = (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = ((e.clientX - r.left) / r.width) * VIEW.width;
      this.mouse.y = ((e.clientY - r.top) / r.height) * VIEW.height;
    };
    canvas.addEventListener('mousemove', (e) => {
      toCanvas(e);
      this.mouse.moved += Math.abs(e.movementX);
      if (this.mouse.moved > 400) this.mouse.steerMode = true;
    });
    canvas.addEventListener('mousedown', (e) => {
      toCanvas(e);
      if (e.button === 0) {
        this.mouse.left = true;
        this.mouse.clicked = true;
      }
      if (e.button === 2) this.mouse.right = true;
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouse.left = false;
      if (e.button === 2) this.mouse.right = false;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  down(...codes) {
    return codes.some((c) => this.keys.has(c));
  }

  wasPressed(...codes) {
    return codes.some((c) => this.pressed.has(c));
  }

  kartControls() {
    let steer = (this.down('ArrowRight', 'KeyD') ? 1 : 0) - (this.down('ArrowLeft', 'KeyA') ? 1 : 0);
    if (steer === 0 && this.mouse.steerMode) {
      const off = (this.mouse.x - VIEW.width / 2) / (VIEW.width * 0.3);
      steer = Math.abs(off) < 0.06 ? 0 : Math.max(-1, Math.min(1, off));
    }
    return {
      throttle: this.down('ArrowUp', 'KeyW') || this.mouse.steerMode ? 1 : 0,
      brake: this.down('ArrowDown', 'KeyS') ? 1 : 0,
      steer,
      drift: this.down('ShiftLeft', 'ShiftRight', 'KeyK') || this.mouse.right,
      useItem: this.wasPressed('Space', 'KeyJ') || this.mouse.clicked,
    };
  }

  endFrame() {
    this.pressed.clear();
    this.mouse.clicked = false;
  }
}
