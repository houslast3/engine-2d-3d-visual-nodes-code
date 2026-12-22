// file: engine/math/Ray.js
// Raio 3D e interseções analíticas (itens 75–79).

import { Vector3 } from './Vector3.js';
import { Matrix4 } from './Matrix4.js';

export class Ray {
  constructor(origin = new Vector3(), direction = new Vector3(0, 0, -1)) {
    this.origin = origin;
    this.direction = Vector3.normalize(direction);
  }

  at(t) {
    return new Vector3(
      this.origin.x + this.direction.x * t,
      this.origin.y + this.direction.y * t,
      this.origin.z + this.direction.z * t
    );
  }

  static fromScreen(x, y, camera, width = 1, height = 1) {
    const nx = (x / (width || 1)) * 2 - 1;
    const ny = -(y / (height || 1)) * 2 + 1;
    const invProj = Matrix4.invert(camera.projectionMatrix || Matrix4.identity());
    const invView = Matrix4.invert(camera.viewMatrix || Matrix4.identity());
    const pNear = new Vector3(nx, ny, -1).applyMatrix4(invProj).applyMatrix4(invView);
    const pFar = new Vector3(nx, ny, 1).applyMatrix4(invProj).applyMatrix4(invView);
    return new Ray(pNear, Vector3.sub(pFar, pNear));
  }

  static intersectPlane(ray, plane) {
    const denom = Vector3.dot(plane.normal, ray.direction);
    if (Math.abs(denom) < 1e-6) return null;
    const t = -(Vector3.dot(ray.origin, plane.normal) + plane.constant) / denom;
    if (t < 0) return null;
    return { t, point: ray.at(t), normal: plane.normal.clone() };
  }

  static intersectAABB(ray, aabb) {
    const dir = ray.direction;
    const orig = ray.origin;
    const tx1 = (aabb.min.x - orig.x) / (dir.x || 1e-12);
    const tx2 = (aabb.max.x - orig.x) / (dir.x || 1e-12);
    let tmin = Math.min(tx1, tx2);
    let tmax = Math.max(tx1, tx2);

    const ty1 = (aabb.min.y - orig.y) / (dir.y || 1e-12);
    const ty2 = (aabb.max.y - orig.y) / (dir.y || 1e-12);
    tmin = Math.max(tmin, Math.min(ty1, ty2));
    tmax = Math.min(tmax, Math.max(ty1, ty2));

    const tz1 = (aabb.min.z - orig.z) / (dir.z || 1e-12);
    const tz2 = (aabb.max.z - orig.z) / (dir.z || 1e-12);
    tmin = Math.max(tmin, Math.min(tz1, tz2));
    tmax = Math.min(tmax, Math.max(tz1, tz2));

    if (tmax < Math.max(0, tmin)) return null;
    const t = tmin >= 0 ? tmin : tmax;
    return { t, point: ray.at(t) };
  }

  static intersectSphere(ray, sphere) {
    const oc = Vector3.sub(ray.origin, sphere.center);
    const b = Vector3.dot(oc, ray.direction);
    const c = Vector3.dot(oc, oc) - sphere.radius * sphere.radius;
    const disc = b * b - c;
    if (disc < 0) return null;
    const sq = Math.sqrt(disc);
    let t = -b - sq;
    if (t < 0) t = -b + sq;
    if (t < 0) return null;
    const point = ray.at(t);
    return { t, point, normal: Vector3.normalize(Vector3.sub(point, sphere.center)) };
  }

  static intersectMesh(ray, mesh) {
    if (!mesh || !mesh.positions) return null;
    const pos = mesh.positions;
    const idx = mesh.indices;
    const count = idx ? idx.length : pos.length / 3;
    let closest = null;
    const e1 = new Vector3(), e2 = new Vector3(), h = new Vector3(), s = new Vector3(), q = new Vector3();

    for (let i = 0; i < count; i += 3) {
      const i0 = (idx ? idx[i] : i) * 3;
      const i1 = (idx ? idx[i + 1] : i + 1) * 3;
      const i2 = (idx ? idx[i + 2] : i + 2) * 3;
      const v0 = new Vector3(pos[i0], pos[i0 + 1], pos[i0 + 2]);
      const v1 = new Vector3(pos[i1], pos[i1 + 1], pos[i1 + 2]);
      const v2 = new Vector3(pos[i2], pos[i2 + 1], pos[i2 + 2]);
      e1.copy(v1).sub(v0);
      e2.copy(v2).sub(v0);
      h.copy(ray.direction).cross(e2);
      const a = e1.dot(h);
      if (Math.abs(a) < 1e-6) continue;
      const f = 1 / a;
      s.copy(ray.origin).sub(v0);
      const u = f * s.dot(h);
      if (u < 0 || u > 1) continue;
      q.copy(s).cross(e1);
      const v = f * ray.direction.dot(q);
      if (v < 0 || u + v > 1) continue;
      const t = f * e2.dot(q);
      if (t > 1e-6 && (!closest || t < closest.t)) {
        closest = { t, point: ray.at(t), normal: Vector3.normalize(Vector3.cross(e1, e2)) };
      }
    }
    return closest;
  }
}

export default Ray;
