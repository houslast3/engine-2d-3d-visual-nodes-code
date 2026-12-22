// file: engine/math/Euler.js
// Ângulos de Euler (item 69).

import { Quaternion } from './Quaternion.js';

export class Euler {
  constructor(x = 0, y = 0, z = 0, order = 'XYZ') {
    this.x = x; this.y = y; this.z = z; this.order = order;
  }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  clone() { return new Euler(this.x, this.y, this.z, this.order); }
  toQuat() { return Quaternion.fromEuler(this.x, this.y, this.z); }
  static toQuat(e) { return Quaternion.fromEuler(e.x || 0, e.y || 0, e.z || 0); }
}

export default Euler;
