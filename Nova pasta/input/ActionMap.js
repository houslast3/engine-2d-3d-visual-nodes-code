// file: engine/input/ActionMap.js
// Mapa semântico de ações desacoplado de teclas físicas (itens 406–411, 425–428).

export class ActionMap {
  constructor(keyboard = null) {
    this.keyboard = keyboard;
    this.bindings = new Map();
    this.deadzone = 0.12;
    this.rebindMode = false;
  }

  static create(keyboard = null) { return new ActionMap(keyboard); }
  bind(name, keys) { this.bindings.set(name, Array.isArray(keys) ? keys : [keys]); return this; }
  isActive(name) {
    const keys = this.bindings.get(name) || [];
    return keys.some((k) => this.keyboard?.isDown(k));
  }
  getAxis(name) { return this.isActive(name) ? 1 : 0; }
  onDown(name, fn) {
    for (const k of this.bindings.get(name) || []) this.keyboard?.onDown(k, fn);
  }
  onUp(name, fn) {
    for (const k of this.bindings.get(name) || []) this.keyboard?.onUp(k, fn);
  }
  setDeadzone(v) { this.deadzone = v; return this; }
  setRebindMode(b) { this.rebindMode = Boolean(b); return this; }
  saveBindings() { return JSON.stringify(Array.from(this.bindings.entries())); }
  loadBindings(json) {
    if (typeof json === 'string') {
      this.bindings = new Map(JSON.parse(json));
    }
    return this;
  }
}

export default ActionMap;
