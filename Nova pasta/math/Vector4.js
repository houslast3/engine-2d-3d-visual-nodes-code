// file: engine/math/Vector4.js
// Vetor 4D (item 49).

export class Vector4 {
  constructor(x = 0, y = 0, z = 0, w = 1) {
    this.x = x; this.y = y; this.z = z; this.w = w;
  }
  set(x, y, z, w) { this.x = x; this.y = y; this.z = z; this.w = w; return this; }
  clone() { return new Vector4(this.x, this.y, this.z, this.w); }
  copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; this.w = v.w; return this; }
  toArray() { return [this.x, this.y, this.z, this.w]; }
}

export function Vec4(x = 0, y = 0, z = 0, w = 1) {
  return new Vector4(x, y, z, w);
}

export default Vector4;
