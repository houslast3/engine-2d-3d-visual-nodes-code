// file: engine/math/Quaternion.js
// Quaternion para rotações 3D suaves sem gimbal lock (itens 63–68).

import { Vector3 } from './Vector3.js';

export class Quaternion {
  constructor(x = 0, y = 0, z = 0, w = 1) {
    this.x = x; this.y = y; this.z = z; this.w = w;
  }

  identity() { this.x = 0; this.y = 0; this.z = 0; this.w = 1; return this; }
  clone() { return new Quaternion(this.x, this.y, this.z, this.w); }
  copy(q) { this.x = q.x; this.y = q.y; this.z = q.z; this.w = q.w; return this; }

  normalize() {
    const len = Math.hypot(this.x, this.y, this.z, this.w);
    if (len > 1e-8) {
      this.x /= len; this.y /= len; this.z /= len; this.w /= len;
    } else {
      this.identity();
    }
    return this;
  }

  static identity() { return new Quaternion(0, 0, 0, 1); }

  static fromEuler(x, y, z) {
    const c1 = Math.cos(x / 2), c2 = Math.cos(y / 2), c3 = Math.cos(z / 2);
    const s1 = Math.sin(x / 2), s2 = Math.sin(y / 2), s3 = Math.sin(z / 2);
    return new Quaternion(
      s1 * c2 * c3 + c1 * s2 * s3,
      c1 * s2 * c3 - s1 * c2 * s3,
      c1 * c2 * s3 + s1 * s2 * c3,
      c1 * c2 * c3 - s1 * s2 * s3
    );
  }

  static fromAxisAngle(axis, angle) {
    const n = Vector3.normalize(axis);
    const s = Math.sin(angle / 2);
    return new Quaternion(n.x * s, n.y * s, n.z * s, Math.cos(angle / 2));
  }

  static multiply(a, b) {
    return new Quaternion(
      a.x * b.w + a.w * b.x + a.y * b.z - a.z * b.y,
      a.y * b.w + a.w * b.y + a.z * b.x - a.x * b.z,
      a.z * b.w + a.w * b.z + a.x * b.y - a.y * b.x,
      a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z
    );
  }

  static slerp(a, b, t) {
    let bx = b.x, by = b.y, bz = b.z, bw = b.w;
    let cosHalf = a.x * bx + a.y * by + a.z * bz + a.w * bw;
    if (cosHalf < 0) {
      cosHalf = -cosHalf;
      bx = -bx; by = -by; bz = -bz; bw = -bw;
    }
    if (cosHalf >= 0.9999) {
      return new Quaternion(
        a.x + t * (bx - a.x),
        a.y + t * (by - a.y),
        a.z + t * (bz - a.z),
        a.w + t * (bw - a.w)
      ).normalize();
    }
    const half = Math.acos(cosHalf);
    const sinHalf = Math.sqrt(1 - cosHalf * cosHalf);
    const rA = Math.sin((1 - t) * half) / sinHalf;
    const rB = Math.sin(t * half) / sinHalf;
    return new Quaternion(
      a.x * rA + bx * rB,
      a.y * rA + by * rB,
      a.z * rA + bz * rB,
      a.w * rA + bw * rB
    );
  }

  static rotateVec(q, v) {
    const qx = q.x, qy = q.y, qz = q.z, qw = q.w;
    const vx = v.x, vy = v.y, vz = v.z;
    const ix = qw * vx + qy * vz - qz * vy;
    const iy = qw * vy + qz * vx - qx * vz;
    const iz = qw * vz + qx * vy - qy * vx;
    const iw = -qx * vx - qy * vy - qz * vz;
    return new Vector3(
      ix * qw + iw * -qx + iy * -qz - iz * -qy,
      iy * qw + iw * -qy + iz * -qx - ix * -qz,
      iz * qw + iw * -qz + ix * -qy - iy * -qx
    );
  }
}

export const Quat = Quaternion;
export default Quaternion;
