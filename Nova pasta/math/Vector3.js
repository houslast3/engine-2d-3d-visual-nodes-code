// file: engine/math/Vector3.js
// Vetor 3D com operações completas de instância e estáticas (itens 36–48).

/**
 * Representa um vetor tridimensional (x, y, z).
 */
export class Vector3 {
  /**
   * @param {number} [x=0]
   * @param {number} [y=0]
   * @param {number} [z=0]
   */
  constructor(x = 0, y = 0, z = 0) {
    this.x = x;
    this.y = y;
    this.z = z;
  }

  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  clone() { return new Vector3(this.x, this.y, this.z); }
  copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
  add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; }
  sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; }
  mul(s) { this.x *= s; this.y *= s; this.z *= s; return this; }
  addScaled(v, s) { this.x += v.x * s; this.y += v.y * s; this.z += v.z * s; return this; }
  dot(v) { return this.x * v.x + this.y * v.y + this.z * v.z; }
  cross(v) {
    const x = this.y * v.z - this.z * v.y;
    const y = this.z * v.x - this.x * v.z;
    const z = this.x * v.y - this.y * v.x;
    this.x = x; this.y = y; this.z = z;
    return this;
  }
  lengthSq() { return this.x * this.x + this.y * this.y + this.z * this.z; }
  length() { return Math.hypot(this.x, this.y, this.z); }
  normalize() {
    const len = this.length();
    if (len > 1e-8) { this.x /= len; this.y /= len; this.z /= len; }
    return this;
  }
  lerp(v, t) {
    this.x += (v.x - this.x) * t;
    this.y += (v.y - this.y) * t;
    this.z += (v.z - this.z) * t;
    return this;
  }
  distanceTo(v) { return Math.hypot(v.x - this.x, v.y - this.y, v.z - this.z); }
  negate() { this.x = -this.x; this.y = -this.y; this.z = -this.z; return this; }
  toArray() { return [this.x, this.y, this.z]; }

  applyMatrix4(m) {
    const e = m.elements || m;
    const x = this.x, y = this.y, z = this.z;
    const w = 1 / (e[3] * x + e[7] * y + e[11] * z + e[15] || 1);
    this.x = (e[0] * x + e[4] * y + e[8] * z + e[12]) * w;
    this.y = (e[1] * x + e[5] * y + e[9] * z + e[13]) * w;
    this.z = (e[2] * x + e[6] * y + e[10] * z + e[14]) * w;
    return this;
  }

  static add(a, b) { return new Vector3(a.x + b.x, a.y + b.y, a.z + b.z); }
  static sub(a, b) { return new Vector3(a.x - b.x, a.y - b.y, a.z - b.z); }
  static mul(a, s) { return new Vector3(a.x * s, a.y * s, a.z * s); }
  static cross(a, b) {
    return new Vector3(
      a.y * b.z - a.z * b.y,
      a.z * b.x - a.x * b.z,
      a.x * b.y - a.y * b.x
    );
  }
  static dot(a, b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
  static length(a) { return Math.hypot(a.x, a.y, a.z); }
  static normalize(a) {
    const len = Math.hypot(a.x, a.y, a.z);
    return len > 1e-8 ? new Vector3(a.x / len, a.y / len, a.z / len) : new Vector3(0, 0, 0);
  }
  static lerp(a, b, t) {
    return new Vector3(
      a.x + (b.x - a.x) * t,
      a.y + (b.y - a.y) * t,
      a.z + (b.z - a.z) * t
    );
  }
  static distance(a, b) { return Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z); }
  static reflect(v, n) {
    const d = 2 * Vector3.dot(v, n);
    return new Vector3(v.x - d * n.x, v.y - d * n.y, v.z - d * n.z);
  }
  static project(v, axis) {
    const denom = Vector3.dot(axis, axis);
    if (denom < 1e-8) return new Vector3(0, 0, 0);
    const scale = Vector3.dot(v, axis) / denom;
    return Vector3.mul(axis, scale);
  }
  static angle(a, b) {
    const denom = Math.hypot(a.x, a.y, a.z) * Math.hypot(b.x, b.y, b.z);
    if (denom < 1e-8) return 0;
    const c = Math.max(-1, Math.min(1, Vector3.dot(a, b) / denom));
    return Math.acos(c);
  }
}

/**
 * Fábrica de vetor 3D compatível com `Vec3(x, y, z)`.
 */
export function Vec3(x = 0, y = 0, z = 0) {
  return new Vector3(x, y, z);
}
Object.assign(Vec3, {
  add: Vector3.add,
  sub: Vector3.sub,
  mul: Vector3.mul,
  cross: Vector3.cross,
  dot: Vector3.dot,
  normalize: Vector3.normalize,
  lerp: Vector3.lerp,
  distance: Vector3.distance,
  reflect: Vector3.reflect,
  project: Vector3.project,
  angle: Vector3.angle
});
Object.defineProperty(Vec3, 'length', { value: Vector3.length, configurable: true });

export default Vector3;
