// file: engine/scene/Camera.js
// Câmera perspectiva e ortográfica com shake, follow e orbit (itens 237–250).

import { Node } from './Node.js';
import { Vector3 } from '../math/Vector3.js';
import { Matrix4 } from '../math/Matrix4.js';
import { Frustum } from '../math/Frustum.js';
import { degToRad } from '../math/MathUtils.js';

export class Camera extends Node {
  /**
   * @param {'perspective'|'orthographic'} [type='perspective']
   */
  constructor(type = 'perspective') {
    super('Camera', 'MainCamera');
    this.cameraType = type;
    this.fov = 60;
    this.aspect = 16 / 9;
    this.near = 0.1;
    this.far = 500;
    this.ortho = { left: -10, right: 10, bottom: -10, top: 10 };
    this.active = true;
    this.target = new Vector3(0, 0, 0);
    this.up = new Vector3(0, 1, 0);
    this.projectionMatrix = new Matrix4();
    this.viewMatrix = new Matrix4();
    this._shakeIntensity = 0;
    this._shakeDuration = 0;
    this._shakeElapsed = 0;
    this._followNode = null;
    this._followOffset = new Vector3(0, 4, 10);
    this.updateProjection();
    this.updateView();
  }

  static create(type = 'perspective') { return new Camera(type); }

  setFOV(deg) { this.fov = deg; this.updateProjection(); return this; }
  setNear(n) { this.near = n; this.updateProjection(); return this; }
  setFar(f) { this.far = f; this.updateProjection(); return this; }
  setAspect(a) { this.aspect = a || 1; this.updateProjection(); return this; }
  setOrtho(l, r, b, t) {
    this.cameraType = 'orthographic';
    this.ortho = { left: l, right: r, bottom: b, top: t };
    this.updateProjection();
    return this;
  }
  setActive(bool) { this.active = Boolean(bool); return this; }

  lookAt(target) {
    this.target.set(
      target.x ?? target.position?.x ?? 0,
      target.y ?? target.position?.y ?? 0,
      target.z ?? target.position?.z ?? 0
    );
    this.updateView();
    return this;
  }

  updateProjection() {
    if (this.cameraType === 'orthographic') {
      const o = this.ortho;
      this.projectionMatrix = Matrix4.orthographic(o.left, o.right, o.bottom, o.top, this.near, this.far);
    } else {
      this.projectionMatrix = Matrix4.perspective(degToRad(this.fov), this.aspect, this.near, this.far);
    }
    return this.projectionMatrix;
  }

  updateView() {
    let eye = this.position.clone();
    if (this._shakeDuration > 0 && this._shakeElapsed < this._shakeDuration) {
      const decay = 1 - this._shakeElapsed / this._shakeDuration;
      const amt = this._shakeIntensity * decay;
      eye.x += (Math.random() - 0.5) * 2 * amt;
      eye.y += (Math.random() - 0.5) * 2 * amt;
      eye.z += (Math.random() - 0.5) * 2 * amt;
    }
    this.viewMatrix = Matrix4.lookAt(eye, this.target, this.up);
    return this.viewMatrix;
  }

  shake(intensity = 0.3, duration = 0.25) {
    this._shakeIntensity = intensity;
    this._shakeDuration = duration;
    this._shakeElapsed = 0;
    return this;
  }

  follow(node, offset = new Vector3(0, 5, 10)) {
    this._followNode = node;
    this._followOffset = offset instanceof Vector3 ? offset.clone() : new Vector3(offset.x || 0, offset.y || 5, offset.z || 10);
    return this;
  }

  orbit(target, distance = 12, yaw = 0, pitch = 0.45) {
    const tx = target.x ?? target.position?.x ?? 0;
    const ty = target.y ?? target.position?.y ?? 0;
    const tz = target.z ?? target.position?.z ?? 0;
    const cosP = Math.cos(pitch);
    this.setPosition(
      tx + Math.sin(yaw) * cosP * distance,
      ty + Math.sin(pitch) * distance,
      tz + Math.cos(yaw) * cosP * distance
    );
    this.lookAt(new Vector3(tx, ty, tz));
    return this;
  }

  update(dt) {
    if (this._shakeDuration > 0) {
      this._shakeElapsed += dt;
      if (this._shakeElapsed >= this._shakeDuration) {
        this._shakeDuration = 0;
        this._shakeIntensity = 0;
      }
    }
    if (this._followNode) {
      const p = this._followNode.position;
      this.position.lerp(Vector3.add(p, this._followOffset), Math.min(1, dt * 8));
      this.target.lerp(p, Math.min(1, dt * 10));
    }
    this.updateView();
  }

  screenToWorld(x, y, width = 1, height = 1) {
    const nx = (x / (width || 1)) * 2 - 1;
    const ny = -(y / (height || 1)) * 2 + 1;
    const inv = Matrix4.invert(Matrix4.multiply(this.projectionMatrix, this.viewMatrix));
    return new Vector3(nx, ny, 0.5).applyMatrix4(inv);
  }

  worldToScreen(v, width = 1, height = 1) {
    const vp = Matrix4.multiply(this.projectionMatrix, this.viewMatrix);
    const p = new Vector3(v.x, v.y, v.z).applyMatrix4(vp);
    return {
      x: (p.x * 0.5 + 0.5) * width,
      y: (-p.y * 0.5 + 0.5) * height,
      z: p.z
    };
  }

  getFrustum() {
    return Frustum.fromCamera(this);
  }
}

export default Camera;
