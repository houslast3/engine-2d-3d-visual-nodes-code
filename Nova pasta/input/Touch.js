// file: engine/input/Touch.js
// Gerenciamento de eventos touch e gestos básicos (itens 397–400, 418–420, 424).

export class TouchInput {
  constructor() {
    this.touches = [];
    this._onStart = [];
    this._onMove = [];
    this._onEnd = [];
    this._lastSwipe = null;
    this._lastPinch = 0;
    this._lastTap = null;
  }

  onStart(fn) { this._onStart.push(fn); }
  onMove(fn) { this._onMove.push(fn); }
  onEnd(fn) { this._onEnd.push(fn); }
  getTouches() { return this.touches; }
  getSwipe() { return this._lastSwipe; }
  getPinch() { return this._lastPinch; }
  getTap() { return this._lastTap; }
  reset() { this.touches = []; this._lastSwipe = null; this._lastPinch = 0; this._lastTap = null; }
}

export default TouchInput;
