// file: engine/math/Sphere.js
// Esfera delimitadora (item 83).

import { Vector3 } from './Vector3.js';

export class Sphere {
  constructor(center = new Vector3(0, 0, 0), radius = 1) {
    this.center = center;
    this.radius = radius;
  }

  static intersects(a, b) {
    const dx = b.center.x - a.center.x;
    const dy = b.center.y - a.center.y;
    const dz = b.center.z - a.center.z;
    const r = a.radius + b.radius;
    return dx * dx + dy * dy + dz * dz <= r * r;
  }

  static contains(s, pt) {
    return Vector3.distance(s.center, pt) <= s.radius;
  }
}

export default Sphere;
