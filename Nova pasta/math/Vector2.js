// file: engine/math/Vector2.js
// Vetor 2D imutável/mutável com operações estáticas (itens 26–35).

/**
 * Representa um vetor bidimensional (x, y).
 */
export class Vector2 {
  /**
   * @param {number} [x=0]
   * @param {number} [y=0]
   */
  constructor(x = 0, y = 0) {
    this.x = x;
    this.y = y;
  }

  set(x, y) { this.x = x; this.y = y; return this; }
  clone() { return new Vector2(this.x, this.y); }
  copy(v) { this.x = v.x; this.y = v.y; return this; }
  add(v) { this.x += v.x; this.y += v.y; return this; }
  sub(v) { this.x -= v.x; this.y -= v.y; return this; }
  mul(s) { this.x *= s; this.y *= s; return this; }
  dot(v) { return this.x * v.x + this.y * v.y; }
  lengthSq() { return this.x * this.x + this.y * this.y; }
  length() { return Math.hypot(this.x, this.y); }
  normalize() {
    const len = this.length();
    if (len > 1e-8) { this.x /= len; this.y /= len; }
    return this;
  }
  lerp(v, t) {
    this.x += (v.x - this.x) * t;
    this.y += (v.y - this.y) * t;
    return this;
  }
  distanceTo(v) { return Math.hypot(v.x - this.x, v.y - this.y); }
  angle() { return Math.atan2(this.y, this.x); }
  toArray() { return [this.x, this.y]; }

  static add(a, b) { return new Vector2(a.x + b.x, a.y + b.y); }
  static sub(a, b) { return new Vector2(a.x - b.x, a.y - b.y); }
  static mul(a, s) { return new Vector2(a.x * s, a.y * s); }
  static dot(a, b) { return a.x * b.x + a.y * b.y; }
  static length(a) { return Math.hypot(a.x, a.y); }
  static normalize(a) {
    const len = Math.hypot(a.x, a.y);
    return len > 1e-8 ? new Vector2(a.x / len, a.y / len) : new Vector2(0, 0);
  }
  static lerp(a, b, t) { return new Vector2(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t); }
  static distance(a, b) { return Math.hypot(b.x - a.x, b.y - a.y); }
  static angle(a) { return Math.atan2(a.y, a.x); }
}

/**
 * Fábrica de vetor 2D compatível com `Vec2(x, y)`.
 * @param {number} [x=0]
 * @param {number} [y=0]
 * @returns {Vector2}
 */
export function Vec2(x = 0, y = 0) {
  return new Vector2(x, y);
}
Object.assign(Vec2, {
  add: Vector2.add,
  sub: Vector2.sub,
  mul: Vector2.mul,
  dot: Vector2.dot,
  normalize: Vector2.normalize,
  lerp: Vector2.lerp,
  distance: Vector2.distance,
  angle: Vector2.angle
});
Object.defineProperty(Vec2, 'length', { value: Vector2.length, configurable: true });

export default Vector2;
