// file: engine/assets/AssetLoader.js
// Gerenciador central de assets com cache, bundles, busca e drag-and-drop (itens 471–510).

import { AssetCache } from './AssetCache.js';
import { ModelLoader } from './ModelLoader.js';
import { TextureLoader } from './TextureLoader.js';
import { AudioLoader } from './AudioLoader.js';
import { FontLoader } from './FontLoader.js';
import { VideoLoader } from './VideoLoader.js';
import { GeometryUtils } from '../geometry/GeometryUtils.js';

export class AssetLoader {
  constructor() {
    this.cache = new AssetCache();
    this.bundles = new Map();
    this.mounts = new Map();
    this.watchers = new Map();
    this._progressCbs = [];
    this._errorCbs = [];
    this._completeCbs = [];
    this._dragged = null;
    this.dragging = {
      get: () => this._dragged,
      set: (a) => { this._dragged = a; }
    };
    // Assets procedurais integrados para o Asset Browser
    const builtIn = [
      { path: 'models/box.prim', name: 'Cube', type: 'model', icon: '🧊', geometry: 'box' },
      { path: 'models/sphere.prim', name: 'Sphere', type: 'model', icon: '⚪', geometry: 'sphere' },
      { path: 'models/cylinder.prim', name: 'Cylinder', type: 'model', icon: '🛢', geometry: 'cylinder' },
      { path: 'models/cone.prim', name: 'Cone', type: 'model', icon: '🔺', geometry: 'cone' },
      { path: 'models/torus.prim', name: 'Torus', type: 'model', icon: '🍩', geometry: 'torus' },
      { path: 'models/capsule.prim', name: 'Capsule', type: 'model', icon: '💊', geometry: 'capsule' },
      { path: 'models/plane.prim', name: 'Plane', type: 'model', icon: '▭', geometry: 'plane' },
      { path: 'models/icosahedron.prim', name: 'Crystal', type: 'model', icon: '💎', geometry: 'icosahedron' },
      { path: 'textures/grid_neon.tex', name: 'Grid Neon', type: 'texture', icon: '🟦' },
      { path: 'textures/marble.tex', name: 'Marble', type: 'texture', icon: '🪨' },
      { path: 'audio/jump.sfx', name: 'Jump SFX', type: 'audio', icon: '🔊' },
      { path: 'audio/coin.sfx', name: 'Coin SFX', type: 'audio', icon: '🪙' },
      { path: 'audio/hit.sfx', name: 'Hit SFX', type: 'audio', icon: '💥' },
      { path: 'prefabs/platform.prefab', name: 'Platform', type: 'prefab', icon: '🧱', geometry: 'box' },
      { path: 'prefabs/enemy.prefab', name: 'Enemy Bot', type: 'prefab', icon: '👾', geometry: 'sphere' },
      { path: 'prefabs/coin.prefab', name: 'Coin Orb', type: 'prefab', icon: '✨', geometry: 'octahedron' }
    ];
    for (const a of builtIn) this.cache.set(a.path, a);
  }

  async loadModel(url) { return this.cache.get(url) || this.cache.set(url, await ModelLoader.load(url)); }
  async loadTexture(url) { return this.cache.get(url) || this.cache.set(url, TextureLoader.load(url)); }
  async loadAudio(url) { return this.cache.get(url) || this.cache.set(url, await AudioLoader.load(url)); }
  async loadFont(url, name = 'CustomFont') { return FontLoader.load(name, url); }
  async loadJSON(url) { const r = await fetch(url); return this.cache.set(url, await r.json()); }
  async loadText(url) { const r = await fetch(url); return this.cache.set(url, await r.text()); }
  loadVideo(url) { return this.cache.set(url, VideoLoader.load(url)); }
  async loadShader(url) { return this.loadText(url); }
  async loadPrefab(url) { return this.loadJSON(url); }

  async preloadAll(list = []) {
    let done = 0;
    for (const item of list) {
      try {
        await this.loadJSON(item);
      } catch (e) {
        for (const fn of this._errorCbs) fn(e, item);
      }
      done++;
      for (const fn of this._progressCbs) fn(done / Math.max(1, list.length), item);
    }
    for (const fn of this._completeCbs) fn();
  }

  onProgress(fn) { this._progressCbs.push(fn); }
  onError(fn) { this._errorCbs.push(fn); }
  onComplete(fn) { this._completeCbs.push(fn); }
  get(path) { return this.cache.get(path); }
  has(path) { return this.cache.has(path); }
  unload(path) { return this.cache.delete(path); }
  clear() { this.cache.clear(); }
  bundle(list, name) { this.bundles.set(name, list); return name; }
  async loadBundle(name) { return this.preloadAll(this.bundles.get(name) || []); }
  unloadBundle(name) { for (const p of this.bundles.get(name) || []) this.unload(p); }
  importGLTF(data) { return { format: 'gltf', data }; }
  importOBJ(data) { return GeometryUtils.fromOBJ(data); }
  importFBX(data) { return { format: 'fbx', data }; }
  importTexture(data, type = 'image/png') { return { data, type }; }
  importKtx2(data) { return { format: 'ktx2', data }; }
  importBasis(data) { return { format: 'basis', data }; }
  exportJSON(obj) { return JSON.stringify(obj, null, 2); }
  exportGLTF(scene) { return JSON.stringify({ asset: { version: '2.0' }, scene: scene?.serialize?.() || {} }); }
  createThumbnail(asset, size = 64) { return { asset, size }; }
  watch(path, cb) { this.watchers.set(path, cb); }
  mount(mp, provider) { this.mounts.set(mp, provider); }
  unmount(mp) { this.mounts.delete(mp); }
  list(type = null) {
    const all = Array.from(this.cache.map.values());
    return type && type !== 'all' ? all.filter((a) => a.type === type) : all;
  }
  search(q) {
    const s = String(q || '').toLowerCase();
    return this.list().filter((a) => (a.name || a.path || '').toLowerCase().includes(s));
  }
  stats() { return { count: this.cache.size(), bundles: this.bundles.size }; }
  dispose() { this.clear(); this.bundles.clear(); }
}

export default AssetLoader;
