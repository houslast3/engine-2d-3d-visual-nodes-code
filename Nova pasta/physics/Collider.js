// file: engine/physics/Collider.js
// Colisor 3D box/sphere/capsule/mesh com callbacks de colisão (itens 292–301).

import { Vector3 } from '../math/Vector3.js';
import { AABB } from '../math/AABB.js';

export class Collider {
  constructor(shape = 'box', params = {}) {
    this.type = 'Collider';
    this.shape = shape;
    this.size = params.size ? new Vector3(params.size.x ?? params.size[0] ?? 1, params.size.y ?? params.size[1] ?? 1, params.size.z ?? params.size[2] ?? 1) : new Vector3(1, 1, 1);
    this.radius = params.radius ?? 0.5;
    this.height = params.height ?? 1;
    this.mesh = params.mesh || null;
    this.isTrigger = false;
    this.layer = 1;
    this.mask = 0xffff;
    this.node = null;
    this._onEnter = [];
    this._onStay = [];
    this._onExit = [];
  }

  static box(size = [1, 1, 1]) { return new Collider('box', { size }); }
  static sphere(r = 0.5) { return new Collider('sphere', { radius: r }); }
  static capsule(r = 0.4, h = 1.2) { return new Collider('capsule', { radius: r, height: h }); }
  static mesh(m) { return new Collider('mesh', { mesh: m }); }

  setTrigger(bool) { this.isTrigger = Boolean(bool); return this; }
  setLayer(l) { this.layer = l; return this; }
  setMask(m) { this.mask = m; return this; }
  onEnter(fn) { this._onEnter.push(fn); return this; }
  onStay(fn) { this._onStay.push(fn); return this; }
  onExit(fn) { this._onExit.push(fn); return this; }

  getWorldAABB() {
    const pos = this.node ? this.node.position : new Vector3();
    if (this.shape === 'sphere') {
      const r = this.radius;
      return new AABB(new Vector3(pos.x - r, pos.y - r, pos.z - r), new Vector3(pos.x + r, pos.y + r, pos.z + r));
    }
    return AABB.fromCenterSize(pos, this.size);
  }

  serialize() { return { shape: this.shape, size: this.size.toArray(), radius: this.radius, isTrigger: this.isTrigger }; }
}

export default Collider;
