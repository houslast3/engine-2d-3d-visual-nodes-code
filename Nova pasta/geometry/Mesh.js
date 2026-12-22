// file: engine/geometry/Mesh.js
// Estrutura de geometria indexada compatível com WebGL (itens 141–180).

import { AABB } from '../math/AABB.js';
import { Sphere } from '../math/Sphere.js';
import { Vector3 } from '../math/Vector3.js';

export class Mesh {
  /**
   * @param {{positions:Float32Array|number[], normals?:Float32Array|number[], uvs?:Float32Array|number[], indices?:Uint16Array|Uint32Array|number[], kind?:string}} [data]
   */
  constructor(data = {}) {
    this.kind = data.kind || 'custom';
    this.positions = data.positions instanceof Float32Array ? data.positions : new Float32Array(data.positions || []);
    this.normals = data.normals instanceof Float32Array ? data.normals : new Float32Array(data.normals || []);
    this.uvs = data.uvs instanceof Float32Array ? data.uvs : new Float32Array(data.uvs || []);
    this.tangents = new Float32Array(0);
    if (data.indices) {
      this.indices = (data.indices instanceof Uint16Array || data.indices instanceof Uint32Array)
        ? data.indices
        : new Uint16Array(data.indices);
    } else {
      this.indices = null;
    }
    this.attributes = new Map();
    if (this.positions.length) this.attributes.set('position', { array: this.positions, size: 3 });
    if (this.normals.length) this.attributes.set('normal', { array: this.normals, size: 3 });
    if (this.uvs.length) this.attributes.set('uv', { array: this.uvs, size: 2 });
    this.drawMode = 'TRIANGLES';
    this.instanceCount = 0;
    this.instanceData = [];
    this.boundingBox = null;
    this.boundingSphere = null;
    this._gpuBuffers = null;
    this.dirty = true;
    if (this.positions.length && !this.normals.length) this.computeNormals();
    if (this.positions.length) this.computeBoundingBox();
  }

  get vertexCount() { return this.positions.length / 3; }
  get triangleCount() { return (this.indices ? this.indices.length : this.vertexCount) / 3; }

  setAttribute(name, array, size = 3) {
    const arr = array instanceof Float32Array ? array : new Float32Array(array);
    this.attributes.set(name, { array: arr, size });
    if (name === 'position') this.positions = arr;
    if (name === 'normal') this.normals = arr;
    if (name === 'uv') this.uvs = arr;
    this.dirty = true;
    return this;
  }

  getAttribute(name) { return this.attributes.get(name) || null; }

  setIndex(array) {
    this.indices = array.length > 65535 ? new Uint32Array(array) : new Uint16Array(array);
    this.dirty = true;
    return this;
  }

  getIndex() { return this.indices; }
  setDrawMode(mode) { this.drawMode = mode; return this; }
  setInstanced(count) { this.instanceCount = count; return this; }
  setInstanceData(i, data) { this.instanceData[i] = data; return this; }

  computeNormals() {
    const pos = this.positions;
    const norm = new Float32Array(pos.length);
    const idx = this.indices;
    const count = idx ? idx.length : pos.length / 3;
    for (let i = 0; i < count; i += 3) {
      const i0 = (idx ? idx[i] : i) * 3;
      const i1 = (idx ? idx[i + 1] : i + 1) * 3;
      const i2 = (idx ? idx[i + 2] : i + 2) * 3;
      const ax = pos[i1] - pos[i0], ay = pos[i1 + 1] - pos[i0 + 1], az = pos[i1 + 2] - pos[i0 + 2];
      const bx = pos[i2] - pos[i0], by = pos[i2 + 1] - pos[i0 + 1], bz = pos[i2 + 2] - pos[i0 + 2];
      const nx = ay * bz - az * by;
      const ny = az * bx - ax * bz;
      const nz = ax * by - ay * bx;
      norm[i0] += nx; norm[i0 + 1] += ny; norm[i0 + 2] += nz;
      norm[i1] += nx; norm[i1 + 1] += ny; norm[i1 + 2] += nz;
      norm[i2] += nx; norm[i2 + 1] += ny; norm[i2 + 2] += nz;
    }
    for (let i = 0; i < norm.length; i += 3) {
      const len = Math.hypot(norm[i], norm[i + 1], norm[i + 2]) || 1;
      norm[i] /= len; norm[i + 1] /= len; norm[i + 2] /= len;
    }
    this.normals = norm;
    this.attributes.set('normal', { array: norm, size: 3 });
    this.dirty = true;
    return this;
  }

  computeTangents() {
    this.tangents = new Float32Array(this.positions.length);
    for (let i = 0; i < this.tangents.length; i += 3) {
      this.tangents[i] = 1;
    }
    this.attributes.set('tangent', { array: this.tangents, size: 3 });
    return this;
  }

  computeBoundingBox() {
    const pos = this.positions;
    if (!pos.length) {
      this.boundingBox = new AABB(new Vector3(), new Vector3());
      this.boundingSphere = new Sphere(new Vector3(), 0);
      return this.boundingBox;
    }
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (let i = 0; i < pos.length; i += 3) {
      const x = pos[i], y = pos[i + 1], z = pos[i + 2];
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    }
    this.boundingBox = new AABB(new Vector3(minX, minY, minZ), new Vector3(maxX, maxY, maxZ));
    const center = this.boundingBox.getCenter();
    const size = this.boundingBox.getSize();
    this.boundingSphere = new Sphere(center, Math.hypot(size.x, size.y, size.z) * 0.5);
    return this.boundingBox;
  }

  computeBoundingSphere() {
    if (!this.boundingBox) this.computeBoundingBox();
    return this.boundingSphere;
  }

  clone() {
    return new Mesh({
      kind: this.kind,
      positions: new Float32Array(this.positions),
      normals: new Float32Array(this.normals),
      uvs: new Float32Array(this.uvs),
      indices: this.indices ? this.indices.slice() : null
    });
  }

  dispose(gl = null) {
    if (gl && this._gpuBuffers) {
      for (const buf of Object.values(this._gpuBuffers)) {
        if (buf && gl.deleteBuffer) gl.deleteBuffer(buf);
      }
    }
    this._gpuBuffers = null;
  }
}

export default Mesh;
