// file: engine/math/Plane.js
// Plano 3D definido por normal e distância d (normal·p + d = 0).

import { Vector3 } from './Vector3.js';

export class Plane {
  constructor(normal = new Vector3(0, 1, 0), constant = 0) {
    this.normal = Vector3.normalize(normal);
    this.constant = constant;
  }

  setComponents(nx, ny, nz, d) {
    const len = Math.hypot(nx, ny, nz) || 1;
    this.normal.set(nx / len, ny / len, nz / len);
    this.constant = d / len;
    return this;
  }

  distanceToPoint(p) {
    return Vector3.dot(this.normal, p) + this.constant;
  }
}

export default Plane;
