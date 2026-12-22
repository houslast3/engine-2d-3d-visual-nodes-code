// file: engine/scene/Node.js
// Nó base da hierarquia de cena (itens 110–140).

import { Vector3 } from '../math/Vector3.js';
import { Transform3D } from './Transform3D.js';

let NEXT_NODE_ID = 1;

export class Node {
  /**
   * @param {string} [type='Node']
   * @param {string} [name]
   */
  constructor(type = 'Node', name = '') {
    this.id = `node_${NEXT_NODE_ID++}`;
    this.type = type;
    this.name = name || `${type}_${NEXT_NODE_ID - 1}`;
    this.parent = null;
    /** @type {Array<Node>} */
    this.children = [];
    this.transform = new Transform3D();
    this.visible = true;
    this.enabled = true;
    this.tag = '';
    this.layer = 0;
    this.zIndex = 0;
    /** @type {Array<any>} */
    this.components = [];
    /** @type {Array<{name:string, code:string}>} */
    this.scripts = [];
    this.userData = {};
    this.mesh = null;
    this.material = null;
    this.light = null;
    this.rigidbody = null;
    this.collider = null;
    this.sprite = null;
    this.size2d = null;
    this.color = null;
  }

  static create(type = 'Node', name = '') {
    return new Node(type, name);
  }

  get position() { return this.transform.position; }
  get rotation() { return this.transform.rotation; }
  get scale() { return this.transform.scale; }

  setName(name) { this.name = name; return this; }
  getName() { return this.name; }

  setParent(parent) {
    if (this.parent) {
      this.parent.removeChild(this);
    }
    this.parent = parent || null;
    if (parent && !parent.children.includes(this)) {
      parent.children.push(this);
    }
    this.transform.dirty = true;
    return this;
  }

  getParent() { return this.parent; }

  addChild(child) {
    if (!child || child === this) return this;
    child.setParent(this);
    return this;
  }

  removeChild(child) {
    const idx = this.children.indexOf(child);
    if (idx >= 0) {
      this.children.splice(idx, 1);
      child.parent = null;
    }
    return this;
  }

  getChildren() { return this.children; }

  setPosition(x, y, z = 0) {
    if (typeof x === 'object' && x !== null) {
      this.transform.setPosition(x.x || 0, x.y || 0, x.z || 0);
    } else {
      this.transform.setPosition(x, y, z);
    }
    return this;
  }

  getPosition() { return this.transform.position.clone(); }

  setRotation(x, y, z = 0) {
    if (typeof x === 'object' && x !== null) {
      this.transform.setRotation(x.x || 0, x.y || 0, x.z || 0);
    } else {
      this.transform.setRotation(x, y, z);
    }
    return this;
  }

  getRotation() { return this.transform.rotation.clone(); }

  setScale(x, y = x, z = x) {
    if (typeof x === 'object' && x !== null) {
      this.transform.setScale(x.x ?? 1, x.y ?? 1, x.z ?? 1);
    } else {
      this.transform.setScale(x, y, z);
    }
    return this;
  }

  getScale() { return this.transform.scale.clone(); }

  setVisible(bool) { this.visible = Boolean(bool); return this; }
  setEnabled(bool) { this.enabled = Boolean(bool); return this; }

  addComponent(comp) {
    if (!comp) return this;
    comp.node = this;
    this.components.push(comp);
    if (comp.type === 'Mesh') {
      if (comp.mesh) this.mesh = comp.mesh;
      if (comp.material) this.material = comp.material;
    }
    if (comp.type === 'Rigidbody') this.rigidbody = comp;
    if (comp.type === 'Collider') this.collider = comp;
    if (comp.type === 'Light') this.light = comp;
    if (typeof comp.onAttach === 'function') comp.onAttach(this);
    return this;
  }

  getComponent(type) {
    return this.components.find((c) => c.type === type || c.constructor?.name === type) || null;
  }

  removeComponent(comp) {
    const idx = typeof comp === 'string'
      ? this.components.findIndex((c) => c.type === comp || c.constructor?.name === comp)
      : this.components.indexOf(comp);
    if (idx >= 0) {
      const removed = this.components.splice(idx, 1)[0];
      if (typeof removed?.onDetach === 'function') removed.onDetach(this);
    }
    return this;
  }

  setTag(tag) { this.tag = tag; return this; }
  getTag() { return this.tag; }

  setUserData(k, v) { this.userData[k] = v; return this; }
  getUserData(k) { return this.userData[k]; }

  lookAt(target) {
    const pos = this.getWorldPosition();
    const tx = target.x ?? target.position?.x ?? 0;
    const ty = target.y ?? target.position?.y ?? 0;
    const tz = target.z ?? target.position?.z ?? 0;
    const dx = tx - pos.x;
    const dy = ty - pos.y;
    const dz = tz - pos.z;
    const yaw = Math.atan2(dx, dz);
    const dist = Math.hypot(dx, dz);
    const pitch = -Math.atan2(dy, dist);
    this.setRotation(pitch, yaw, 0);
    return this;
  }

  translate(dx, dy, dz = 0) {
    this.transform.position.x += dx;
    this.transform.position.y += dy;
    this.transform.position.z += dz;
    this.transform.dirty = true;
    return this;
  }

  rotate(axis, angle) {
    if (typeof axis === 'string') {
      this.transform.rotation[axis] += angle;
    } else if (axis && typeof axis === 'object') {
      this.transform.rotation.x += (axis.x || 0) * angle;
      this.transform.rotation.y += (axis.y || 0) * angle;
      this.transform.rotation.z += (axis.z || 0) * angle;
    }
    this.transform.dirty = true;
    return this;
  }

  getWorldPosition() {
    this.updateWorldMatrix(true);
    const e = this.transform.worldMatrix.elements;
    return new Vector3(e[12], e[13], e[14]);
  }

  getForward() {
    this.updateWorldMatrix(true);
    const e = this.transform.worldMatrix.elements;
    return Vector3.normalize(new Vector3(-e[8], -e[9], -e[10]));
  }

  updateWorldMatrix(force = false) {
    if (this.parent) {
      const parentWorld = this.parent.updateWorldMatrix(false);
      if (force) this.transform.dirty = true;
      this.transform.updateMatrix(parentWorld);
    } else {
      if (force) this.transform.dirty = true;
      this.transform.updateMatrix(null);
    }
    return this.transform.worldMatrix;
  }

  addPrefab(prefabId) {
    this.userData.prefabId = prefabId;
    return this;
  }

  traverse(fn) {
    fn(this);
    for (const child of this.children) {
      child.traverse(fn);
    }
  }

  getDescendants(out = []) {
    for (const child of this.children) {
      out.push(child);
      child.getDescendants(out);
    }
    return out;
  }

  removeFromParent() {
    if (this.parent) {
      this.parent.removeChild(this);
    }
    return this;
  }

  clone() {
    const copy = new Node(this.type, `${this.name}_copy`);
    copy.setPosition(this.position.x, this.position.y, this.position.z);
    copy.setRotation(this.rotation.x, this.rotation.y, this.rotation.z);
    copy.setScale(this.scale.x, this.scale.y, this.scale.z);
    copy.visible = this.visible;
    copy.enabled = this.enabled;
    copy.tag = this.tag;
    copy.mesh = this.mesh;
    copy.material = this.material ? { ...this.material } : null;
    copy.userData = structuredClone ? structuredClone(this.userData) : JSON.parse(JSON.stringify(this.userData));
    for (const c of this.children) copy.addChild(c.clone());
    return copy;
  }

  destroy() {
    if (this.parent) this.parent.removeChild(this);
    for (const c of [...this.children]) c.destroy();
    this.components.length = 0;
  }

  serialize() {
    return {
      id: this.id,
      type: this.type,
      name: this.name,
      tag: this.tag,
      visible: this.visible,
      enabled: this.enabled,
      transform: {
        pos: this.position.toArray(),
        rot: this.rotation.toArray(),
        scale: this.scale.toArray()
      },
      material: this.material ? {
        color: this.material.colorHex || '#4f8cff',
        emissive: this.material.emissiveHex || '#000000',
        roughness: this.material.roughness ?? 0.5,
        metallic: this.material.metallic ?? 0.1
      } : null,
      geometry: this.mesh?.kind || this.userData?.geometry || null,
      components: this.components.map((c) => ({ type: c.type || c.constructor?.name, ...(c.serialize ? c.serialize() : {}) })),
      scripts: this.scripts.map((s) => ({ ...s })),
      children: this.children.map((c) => c.serialize())
    };
  }
}

export default Node;
