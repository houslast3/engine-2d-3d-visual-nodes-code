// file: engine/math/AABB.js
// Caixa delimitadora alinhada aos eixos (itens 80–82).

import { Vector3 } from './Vector3.js';

export class AABB {
  constructor(
    min = new Vector3(-0.5, -0.5, -0.5),
    max = new Vector3(0.5, 0.5, 0.5)
  ) {
    this.min = min;
    this.max = max;
  }

  clone() { return new AABB(this.min.clone(), this.max.clone()); }

  getCenter() {
    return new Vector3(
      (this.min.x + this.max.x) * 0.5,
      (this.min.y + this.max.y) * 0.5,
      (this.min.z + this.max.z) * 0.5
    );
  }

  getSize() {
    return new Vector3(
      this.max.x - this.min.x,
      this.max.y - this.min.y,
      this.max.z - this.min.z
    );
  }

  static fromPoints(pts) {
    if (!pts || pts.length === 0) return new AABB(new Vector3(), new Vector3());
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (const p of pts) {
      const x = p.x ?? p[0] ?? 0;
      const y = p.y ?? p[1] ?? 0;
      const z = p.z ?? p[2] ?? 0;
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    }
    return new AABB(new Vector3(minX, minY, minZ), new Vector3(maxX, maxY, maxZ));
  }

  static fromCenterSize(center, size) {
    const hx = size.x * 0.5, hy = size.y * 0.5, hz = size.z * 0.5;
    return new AABB(
      new Vector3(center.x - hx, center.y - hy, center.z - hz),
      new Vector3(center.x + hx, center.y + hy, center.z + hz)
    );
  }

  static intersects(a, b) {
    return (
      a.min.x <= b.max.x && a.max.x >= b.min.x &&
      a.min.y <= b.max.y && a.max.y >= b.min.y &&
      a.min.z <= b.max.z && a.max.z >= b.min.z
    );
  }

  static contains(a, pt) {
    return (
      pt.x >= a.min.x && pt.x <= a.max.x &&
      pt.y >= a.min.y && pt.y <= a.max.y &&
      pt.z >= a.min.z && pt.z <= a.max.z
    );
  }
}

export default AABB;
