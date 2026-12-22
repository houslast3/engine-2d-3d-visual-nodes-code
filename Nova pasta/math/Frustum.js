// file: engine/math/Frustum.js
// Frustum da câmera para culling hierárquico (itens 84–85).

import { Plane } from './Plane.js';
import { Matrix4 } from './Matrix4.js';

export class Frustum {
  constructor() {
    this.planes = Array.from({ length: 6 }, () => new Plane());
  }

  /**
   * Extrai os 6 planos do frustum a partir da matriz viewProjection.
   * @param {Matrix4} vp
   */
  setFromMatrix(vp) {
    const m = vp.elements;
    this.planes[0].setComponents(m[3] - m[0], m[7] - m[4], m[11] - m[8],  m[15] - m[12]); // right
    this.planes[1].setComponents(m[3] + m[0], m[7] + m[4], m[11] + m[8],  m[15] + m[12]); // left
    this.planes[2].setComponents(m[3] + m[1], m[7] + m[5], m[11] + m[9],  m[15] + m[13]); // bottom
    this.planes[3].setComponents(m[3] - m[1], m[7] - m[5], m[11] - m[9],  m[15] - m[13]); // top
    this.planes[4].setComponents(m[3] - m[2], m[7] - m[6], m[11] - m[10], m[15] - m[14]); // far
    this.planes[5].setComponents(m[3] + m[2], m[7] + m[6], m[11] + m[10], m[15] + m[14]); // near
    return this;
  }

  static fromCamera(cam) {
    const f = new Frustum();
    const proj = cam.projectionMatrix || Matrix4.identity();
    const view = cam.viewMatrix || Matrix4.identity();
    const vp = Matrix4.multiply(proj, view);
    return f.setFromMatrix(vp);
  }

  static containsAABB(f, aabb) {
    const planes = f.planes;
    for (let i = 0; i < 6; i++) {
      const p = planes[i];
      const n = p.normal;
      const px = n.x > 0 ? aabb.max.x : aabb.min.x;
      const py = n.y > 0 ? aabb.max.y : aabb.min.y;
      const pz = n.z > 0 ? aabb.max.z : aabb.min.z;
      if (n.x * px + n.y * py + n.z * pz + p.constant < 0) return false;
    }
    return true;
  }
}

export default Frustum;
