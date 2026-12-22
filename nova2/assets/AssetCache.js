// file: engine/assets/AssetCache.js
// Cache em memória de assets carregados.

export class AssetCache {
  constructor() {
    this.enabled = true;
    this.map = new Map();
  }
  enable(b) { this.enabled = Boolean(b); return this; }
  set(k, v) { if (this.enabled) this.map.set(k, v); return v; }
  get(k) { return this.map.get(k) || null; }
  has(k) { return this.map.has(k); }
  delete(k) { return this.map.delete(k); }
  size() { return this.map.size; }
  clear() { this.map.clear(); }
}

export default AssetCache;
