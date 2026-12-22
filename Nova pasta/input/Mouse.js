// file: engine/input/Mouse.js
// Gerenciamento de mouse com posição, delta, scroll e pointer lock (itens 388–396, 421, 423).

import { Ray } from '../math/Ray.js';

export class Mouse {
  constructor(target = null) {
    this.target = target;
    this.pos = { x: 0, y: 0 };
    this.delta = { x: 0, y: 0 };
    this.scroll = 0;
    this._buttons = new Set();
    this._onDown = new Map();
    this._onUp = new Map();
    this._onMove = [];
    if (typeof window !== 'undefined') this.attach(target || window);
  }

  attach(el) {
    if (!el || !el.addEventListener) return;
    this.target = el;
    el.addEventListener('mousedown', (e) => {
      this._buttons.add(e.button);
      for (const fn of this._onDown.get(e.button) || []) fn(e);
    });
    el.addEventListener('mouseup', (e) => {
      this._buttons.delete(e.button);
      for (const fn of this._onUp.get(e.button) || []) fn(e);
    });
    el.addEventListener('mousemove', (e) => {
      const dx = e.movementX ?? (e.clientX - this.pos.x);
      const dy = e.movementY ?? (e.clientY - this.pos.y);
      this.delta.x += dx;
      this.delta.y += dy;
      this.pos.x = e.clientX;
      this.pos.y = e.clientY;
      for (const fn of this._onMove) fn(e, this.delta);
    });
    el.addEventListener('wheel', (e) => { this.scroll += Math.sign(e.deltaY); }, { passive: true });
  }

  onDown(btn, fn) { const a = this._onDown.get(btn) || []; a.push(fn); this._onDown.set(btn, a); }
  onUp(btn, fn) { const a = this._onUp.get(btn) || []; a.push(fn); this._onUp.set(btn, a); }
  onMove(fn) { this._onMove.push(fn); }
  getPosition() { return { ...this.pos }; }
  getDelta() { const d = { ...this.delta }; this.delta.x = 0; this.delta.y = 0; return d; }
  getScroll() { const s = this.scroll; this.scroll = 0; return s; }
  isDown(btn = 0) { return this._buttons.has(btn); }
  lockPointer() { this.target?.requestPointerLock?.(); }
  unlockPointer() { typeof document !== 'undefined' && document.exitPointerLock?.(); }
  getRay(camera, w = 800, h = 450) { return Ray.fromScreen(this.pos.x, this.pos.y, camera, w, h); }
  reset() { this._buttons.clear(); this.delta.x = 0; this.delta.y = 0; this.scroll = 0; }
}

export default Mouse;
