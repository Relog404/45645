// Input: keyboard + mouse lock. Also drives the recoil-free aim smoothing target.
import { clamp } from './utils.js';

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();       // pressed this frame
    this.released = new Set();
    this.mouseDX = 0; this.mouseDY = 0;
    this.lmb = false; this.rmb = false;
    this.lmbPressed = false; this.rmbPressed = false;
    this.locked = false;
    this.sensitivity = 0.0022;
    this.enabled = true;
    this.onLockChange = null;
    this._lastMove = 0;

    window.addEventListener('keydown', (e) => {
      if (!this.enabled) return;
      const k = e.code;
      if (!this.keys.has(k)) this.pressed.add(k);
      this.keys.add(k);
      if (['Tab', 'Space', 'KeyQ', 'KeyR', 'KeyF', 'KeyE', 'Digit1', 'Digit2', 'ShiftLeft'].includes(k)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => {
      const k = e.code;
      this.keys.delete(k);
      this.released.add(k);
    });
    window.addEventListener('blur', () => { this.keys.clear(); this.lmb = this.rmb = false; });
    document.addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      this.mouseDX += e.movementX || 0;
      this.mouseDY += e.movementY || 0;
    });
    document.addEventListener('mousedown', (e) => {
      if (!this.locked || !this.enabled) return;
      if (e.button === 0) { this.lmb = true; this.lmbPressed = true; }
      if (e.button === 2) { this.rmb = true; this.rmbPressed = true; }
    });
    document.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.lmb = false;
      if (e.button === 2) this.rmb = false;
    });
    document.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.canvas;
      if (this.onLockChange) this.onLockChange(this.locked);
      if (!this.locked) { this.lmb = this.rmb = false; this.keys.clear(); }
    });
  }
  requestLock() {
    if (this.locked) return;
    try { this.canvas.requestPointerLock({ unadjustedMovement: false })?.catch?.(() => {}); } catch (e) { try { this.canvas.requestPointerLock(); } catch (e2) {} }
  }
  exitLock() { if (document.pointerLockElement) document.exitPointerLock(); }
  down(k) { return this.keys.has(k); }
  hit(k) { return this.pressed.has(k); }
  mouseDelta() {
    const d = { x: this.mouseDX * this.sensitivity, y: this.mouseDY * this.sensitivity };
    this.mouseDX = 0; this.mouseDY = 0;
    return d;
  }
  consumePressed(code) { return this.pressed.has(code); }
  endFrame() { this.pressed.clear(); this.released.clear(); this.lmbPressed = false; this.rmbPressed = false; }
}

// Virtual key tap helper used by mini-games (A/D and F). Works with keyboard *and* screen taps.
export class Tapper {
  constructor() {
    this.last = new Map();
    this.listeners = new Set();
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this._emit(e.code, 'key');
    });
  }
  _emit(code, src) {
    const now = performance.now();
    if (now - (this.last.get(code) || 0) < 45) return;
    this.last.set(code, now);
    this.listeners.forEach(f => f(code, src));
  }
  onTap(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  tapVirtual(code) { this._emit(code, 'screen'); }
}
export const tapper = new Tapper();
