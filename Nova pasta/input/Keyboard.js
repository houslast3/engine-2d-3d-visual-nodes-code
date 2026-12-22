// file: engine/input/Keyboard.js
// Gerenciamento de teclado com suporte a onDown/onUp/isDown/isPressed/axis (itens 381–387, 422).

export class Keyboard {
  constructor() {
    this._down = new Set();
    this._pressed = new Set();
    this._released = new Set();
    this._onDown = new Map();
    this._onUp = new Map();
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', (e) => {
        const tag = e.target?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) return;
        const k = e.code || e.key;
        if (!this._down.has(k)) this._pressed.add(k);
        this._down.add(k);
        this._down.add(e.key?.toLowerCase?.() || k);
        for (const fn of this._onDown.get(k) || []) fn(e);
        for (const fn of this._onDown.get(e.key?.toLowerCase?.()) || []) fn(e);
        for (const fn of this._onDown.get('*') || []) fn(e);
      });
      window.addEventListener('keyup', (e) => {
        const k = e.code || e.key;
        this._down.delete(k);
        this._down.delete(e.key?.toLowerCase?.() || k);
        this._released.add(k);
        for (const fn of this._onUp.get(k) || []) fn(e);
        for (const fn of this._onUp.get(e.key?.toLowerCase?.()) || []) fn(e);
      });
    }
  }

  onDown(key, fn) {
    const arr = this._onDown.get(key) || [];
    arr.push(fn);
    this._onDown.set(key, arr);
    return () => { this._onDown.set(key, (this._onDown.get(key) || []).filter((f) => f !== fn)); };
  }
  onUp(key, fn) {
    const arr = this._onUp.get(key) || [];
    arr.push(fn);
    this._onUp.set(key, arr);
    return () => { this._onUp.set(key, (this._onUp.get(key) || []).filter((f) => f !== fn)); };
  }
  isDown(key) { return this._down.has(key) || this._down.has(String(key).toLowerCase()); }
  isPressed(key) { return this._pressed.has(key); }
  isReleased(key) { return this._released.has(key); }
  getAxis(neg, pos) { return (this.isDown(pos) ? 1 : 0) - (this.isDown(neg) ? 1 : 0); }
  getVector(up, down, left, right) { return { x: this.getAxis(left, right), y: this.getAxis(down, up) }; }
  endFrame() { this._pressed.clear(); this._released.clear(); }
  reset() { this._down.clear(); this._pressed.clear(); this._released.clear(); }
}

export default Keyboard;
