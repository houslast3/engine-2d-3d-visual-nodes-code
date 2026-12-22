// file: engine/math/Matrix4.js
// Matriz 4x4 column-major compatível com WebGL (itens 50–62).

import { Vector3 } from './Vector3.js';
import { Quaternion } from './Quaternion.js';

export class Matrix4 {
  constructor(elements) {
    this.elements = elements
      ? new Float32Array(elements)
      : new Float32Array([
          1, 0, 0, 0,
          0, 1, 0, 0,
          0, 0, 1, 0,
          0, 0, 0, 1
        ]);
  }

  clone() { return new Matrix4(this.elements); }
  copy(m) { this.elements.set(m.elements); return this; }

  identity() {
    this.elements.set([
      1, 0, 0, 0,
      0, 1, 0, 0,
      0, 0, 1, 0,
      0, 0, 0, 1
    ]);
    return this;
  }

  static identity() { return new Matrix4(); }

  static multiply(a, b) {
    const ae = a.elements, be = b.elements;
    const out = new Matrix4();
    const te = out.elements;
    for (let col = 0; col < 4; col++) {
      const c = col * 4;
      const b0 = be[c], b1 = be[c + 1], b2 = be[c + 2], b3 = be[c + 3];
      te[c]     = ae[0] * b0 + ae[4] * b1 + ae[8]  * b2 + ae[12] * b3;
      te[c + 1] = ae[1] * b0 + ae[5] * b1 + ae[9]  * b2 + ae[13] * b3;
      te[c + 2] = ae[2] * b0 + ae[6] * b1 + ae[10] * b2 + ae[14] * b3;
      te[c + 3] = ae[3] * b0 + ae[7] * b1 + ae[11] * b2 + ae[15] * b3;
    }
    return out;
  }

  multiply(b) {
    const res = Matrix4.multiply(this, b);
    this.elements.set(res.elements);
    return this;
  }

  static translate(v) {
    const m = new Matrix4();
    m.elements[12] = v.x;
    m.elements[13] = v.y;
    m.elements[14] = v.z;
    return m;
  }

  static rotate(q) {
    const m = new Matrix4();
    const e = m.elements;
    const x = q.x, y = q.y, z = q.z, w = q.w;
    const x2 = x + x, y2 = y + y, z2 = z + z;
    const xx = x * x2, xy = x * y2, xz = x * z2;
    const yy = y * y2, yz = y * z2, zz = z * z2;
    const wx = w * x2, wy = w * y2, wz = w * z2;

    e[0] = 1 - (yy + zz); e[4] = xy - wz;       e[8]  = xz + wy;
    e[1] = xy + wz;       e[5] = 1 - (xx + zz); e[9]  = yz - wx;
    e[2] = xz - wy;       e[6] = yz + wx;       e[10] = 1 - (xx + yy);
    return m;
  }

  static scale(v) {
    const m = new Matrix4();
    m.elements[0] = v.x;
    m.elements[5] = v.y;
    m.elements[10] = v.z;
    return m;
  }

  static compose(pos, rot, scale) {
    const m = new Matrix4();
    const e = m.elements;
    const q = (rot && rot.w !== undefined) ? rot : Quaternion.fromEuler(rot?.x || 0, rot?.y || 0, rot?.z || 0);
    const x = q.x, y = q.y, z = q.z, w = q.w;
    const x2 = x + x, y2 = y + y, z2 = z + z;
    const xx = x * x2, xy = x * y2, xz = x * z2;
    const yy = y * y2, yz = y * z2, zz = z * z2;
    const wx = w * x2, wy = w * y2, wz = w * z2;
    const sx = scale?.x ?? 1, sy = scale?.y ?? 1, sz = scale?.z ?? 1;

    e[0] = (1 - (yy + zz)) * sx;
    e[1] = (xy + wz) * sx;
    e[2] = (xz - wy) * sx;
    e[3] = 0;

    e[4] = (xy - wz) * sy;
    e[5] = (1 - (xx + zz)) * sy;
    e[6] = (yz + wx) * sy;
    e[7] = 0;

    e[8]  = (xz + wy) * sz;
    e[9]  = (yz - wx) * sz;
    e[10] = (1 - (xx + yy)) * sz;
    e[11] = 0;

    e[12] = pos?.x ?? 0;
    e[13] = pos?.y ?? 0;
    e[14] = pos?.z ?? 0;
    e[15] = 1;
    return m;
  }

  static decompose(m) {
    const e = m.elements;
    const pos = new Vector3(e[12], e[13], e[14]);
    const sx = Math.hypot(e[0], e[1], e[2]) || 1;
    const sy = Math.hypot(e[4], e[5], e[6]) || 1;
    const sz = Math.hypot(e[8], e[9], e[10]) || 1;
    const scale = new Vector3(sx, sy, sz);

    const m00 = e[0] / sx, m01 = e[4] / sy, m02 = e[8] / sz;
    const m10 = e[1] / sx, m11 = e[5] / sy, m12 = e[9] / sz;
    const m20 = e[2] / sx, m21 = e[6] / sy, m22 = e[10] / sz;
    const trace = m00 + m11 + m22;
    const rot = new Quaternion();
    if (trace > 0) {
      const s = 0.5 / Math.sqrt(trace + 1.0);
      rot.w = 0.25 / s;
      rot.x = (m21 - m12) * s;
      rot.y = (m02 - m20) * s;
      rot.z = (m10 - m01) * s;
    } else if (m00 > m11 && m00 > m22) {
      const s = 2 * Math.sqrt(1 + m00 - m11 - m22);
      rot.w = (m21 - m12) / s;
      rot.x = 0.25 * s;
      rot.y = (m01 + m10) / s;
      rot.z = (m02 + m20) / s;
    } else if (m11 > m22) {
      const s = 2 * Math.sqrt(1 + m11 - m00 - m22);
      rot.w = (m02 - m20) / s;
      rot.x = (m01 + m10) / s;
      rot.y = 0.25 * s;
      rot.z = (m12 + m21) / s;
    } else {
      const s = 2 * Math.sqrt(1 + m22 - m00 - m11);
      rot.w = (m10 - m01) / s;
      rot.x = (m02 + m20) / s;
      rot.y = (m12 + m21) / s;
      rot.z = 0.25 * s;
    }
    return { pos, rot, scale };
  }

  static perspective(fovRad, aspect, near, far) {
    const m = new Matrix4();
    const e = m.elements;
    const f = 1 / Math.tan(fovRad / 2);
    const nf = 1 / (near - far);
    e[0] = f / (aspect || 1); e[1] = 0; e[2] = 0; e[3] = 0;
    e[4] = 0; e[5] = f; e[6] = 0; e[7] = 0;
    e[8] = 0; e[9] = 0; e[10] = (far + near) * nf; e[11] = -1;
    e[12] = 0; e[13] = 0; e[14] = 2 * far * near * nf; e[15] = 0;
    return m;
  }

  static orthographic(l, r, b, t, n, f) {
    const m = new Matrix4();
    const e = m.elements;
    const lr = 1 / (l - r);
    const bt = 1 / (b - t);
    const nf = 1 / (n - f);
    e[0] = -2 * lr; e[1] = 0; e[2] = 0; e[3] = 0;
    e[4] = 0; e[5] = -2 * bt; e[6] = 0; e[7] = 0;
    e[8] = 0; e[9] = 0; e[10] = 2 * nf; e[11] = 0;
    e[12] = (l + r) * lr;
    e[13] = (t + b) * bt;
    e[14] = (f + n) * nf;
    e[15] = 1;
    return m;
  }

  static lookAt(eye, target, up = new Vector3(0, 1, 0)) {
    const z = Vector3.sub(eye, target);
    if (z.lengthSq() < 1e-8) z.z = 1;
    z.normalize();
    let x = Vector3.cross(up, z);
    if (x.lengthSq() < 1e-8) {
      x = Vector3.cross(new Vector3(0, 0, 1), z);
    }
    x.normalize();
    const y = Vector3.cross(z, x);

    const m = new Matrix4();
    const e = m.elements;
    e[0] = x.x; e[4] = x.y; e[8]  = x.z; e[12] = -Vector3.dot(x, eye);
    e[1] = y.x; e[5] = y.y; e[9]  = y.z; e[13] = -Vector3.dot(y, eye);
    e[2] = z.x; e[6] = z.y; e[10] = z.z; e[14] = -Vector3.dot(z, eye);
    e[3] = 0;   e[7] = 0;   e[11] = 0;   e[15] = 1;
    return m;
  }

  static transpose(m) {
    const e = m.elements;
    return new Matrix4([
      e[0], e[4], e[8],  e[12],
      e[1], e[5], e[9],  e[13],
      e[2], e[6], e[10], e[14],
      e[3], e[7], e[11], e[15]
    ]);
  }

  static determinant(m) {
    const a = m.elements;
    const b00 = a[0]*a[5] - a[1]*a[4], b01 = a[0]*a[6] - a[2]*a[4];
    const b02 = a[0]*a[7] - a[3]*a[4], b03 = a[1]*a[6] - a[2]*a[5];
    const b04 = a[1]*a[7] - a[3]*a[5], b05 = a[2]*a[7] - a[3]*a[6];
    const b06 = a[8]*a[13] - a[9]*a[12], b07 = a[8]*a[14] - a[10]*a[12];
    const b08 = a[8]*a[15] - a[11]*a[12], b09 = a[9]*a[14] - a[10]*a[13];
    const b10 = a[9]*a[15] - a[11]*a[13], b11 = a[10]*a[15] - a[11]*a[14];
    return b00*b11 - b01*b10 + b02*b09 + b03*b08 - b04*b07 + b05*b06;
  }

  static invert(m) {
    const a = m.elements;
    const out = new Matrix4();
    const t = out.elements;
    const b00 = a[0]*a[5] - a[1]*a[4], b01 = a[0]*a[6] - a[2]*a[4];
    const b02 = a[0]*a[7] - a[3]*a[4], b03 = a[1]*a[6] - a[2]*a[5];
    const b04 = a[1]*a[7] - a[3]*a[5], b05 = a[2]*a[7] - a[3]*a[6];
    const b06 = a[8]*a[13] - a[9]*a[12], b07 = a[8]*a[14] - a[10]*a[12];
    const b08 = a[8]*a[15] - a[11]*a[12], b09 = a[9]*a[14] - a[10]*a[13];
    const b10 = a[9]*a[15] - a[11]*a[13], b11 = a[10]*a[15] - a[11]*a[14];
    let det = b00*b11 - b01*b10 + b02*b09 + b03*b08 - b04*b07 + b05*b06;
    if (Math.abs(det) < 1e-10) return out.identity();
    det = 1 / det;

    t[0]  = (a[5]*b11 - a[6]*b10 + a[7]*b09) * det;
    t[1]  = (a[2]*b10 - a[1]*b11 - a[3]*b09) * det;
    t[2]  = (a[13]*b05 - a[14]*b04 + a[15]*b03) * det;
    t[3]  = (a[10]*b04 - a[9]*b05 - a[11]*b03) * det;
    t[4]  = (a[6]*b08 - a[4]*b11 - a[7]*b07) * det;
    t[5]  = (a[0]*b11 - a[2]*b08 + a[3]*b07) * det;
    t[6]  = (a[14]*b02 - a[12]*b05 - a[15]*b01) * det;
    t[7]  = (a[8]*b05 - a[10]*b02 + a[11]*b01) * det;
    t[8]  = (a[4]*b10 - a[5]*b08 + a[7]*b06) * det;
    t[9]  = (a[1]*b08 - a[0]*b10 - a[3]*b06) * det;
    t[10] = (a[12]*b04 - a[13]*b02 + a[15]*b00) * det;
    t[11] = (a[9]*b02 - a[8]*b04 - a[11]*b00) * det;
    t[12] = (a[5]*b07 - a[4]*b09 - a[6]*b06) * det;
    t[13] = (a[0]*b09 - a[1]*b07 + a[2]*b06) * det;
    t[14] = (a[13]*b01 - a[12]*b03 - a[14]*b00) * det;
    t[15] = (a[8]*b03 - a[9]*b01 + a[10]*b00) * det;
    return out;
  }
}

export default Matrix4;
