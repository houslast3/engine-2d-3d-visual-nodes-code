// file: engine/scene/Scene.js
// Cena raiz contendo hierarquia de nós, luzes, câmera ativa e ciclo de vida (itens 101–109).

import { Node } from './Node.js';
import { Camera } from './Camera.js';
import { Color } from '../math/Color.js';

export class Scene {
  /**
   * @param {string} [name='MainScene']
   */
  constructor(name = 'MainScene') {
    this.name = name;
    this.root = new Node('SceneRoot', name);
    this.activeCamera = new Camera('perspective');
    this.activeCamera.setPosition(0, 6, 14);
    this.activeCamera.lookAt({ x: 0, y: 1, z: 0 });
    this.lights = [];
    this.backgroundColor = Color.hex('#0d1220');
    this.fog = { enabled: true, color: Color.hex('#0d1220'), near: 25, far: 95 };
    this.camera2D = { x: 0, y: 0, zoom: 1 };
    this.onFixedUpdateFn = null;
    this.onUpdateFn = null;
    this.onRender2DFn = null;
  }

  static create(name = 'MainScene') { return new Scene(name); }

  add(node) {
    if (!node) return this;
    this.root.addChild(node);
    if (node.light && !this.lights.includes(node.light)) {
      this.lights.push(node.light);
    }
    return node;
  }

  remove(node) {
    if (!node) return this;
    this.root.removeChild(node);
    if (node.light) {
      const idx = this.lights.indexOf(node.light);
      if (idx >= 0) this.lights.splice(idx, 1);
    }
    return this;
  }

  find(name) {
    let found = null;
    this.traverse((n) => {
      if (!found && (n.name === name || n.id === name)) found = n;
    });
    return found;
  }

  findByTag(tag) {
    const res = [];
    this.traverse((n) => { if (n.tag === tag) res.push(n); });
    return res;
  }

  findByType(type) {
    const res = [];
    this.traverse((n) => { if (n.type === type) res.push(n); });
    return res;
  }

  traverse(fn) {
    this.root.traverse(fn);
  }

  getRoot() { return this.root; }

  clear() {
    for (const c of [...this.root.children]) {
      this.root.removeChild(c);
    }
    this.lights.length = 0;
    return this;
  }

  fixedUpdate(dt) {
    if (this.onFixedUpdateFn) this.onFixedUpdateFn(dt);
    this.traverse((n) => {
      if (!n.enabled) return;
      for (const comp of n.components) {
        if (typeof comp.onFixedUpdate === 'function') comp.onFixedUpdate(dt);
      }
    });
  }

  update(dt) {
    if (this.onUpdateFn) this.onUpdateFn(dt);
    this.activeCamera?.update?.(dt);
    this.traverse((n) => {
      if (!n.enabled) return;
      if (n.parent) {
        n.transform.updateMatrix(n.parent.transform.worldMatrix);
      } else {
        n.transform.updateMatrix(null);
      }
      for (const comp of n.components) {
        if (typeof comp.onUpdate === 'function') comp.onUpdate(dt);
      }
    });
  }

  serialize() {
    return {
      name: this.name,
      backgroundColor: typeof this.backgroundColor?.toHex === 'function' ? this.backgroundColor.toHex() : String(this.backgroundColor || '#090d1f'),
      nodes: this.root.children.map((c) => c.serialize())
    };
  }

  deserialize(data) {
    if (!data) return;
    if (data.name) this.name = data.name;
    if (data.backgroundColor) this.backgroundColor = Color.hex(data.backgroundColor);
  }
}

export default Scene;
