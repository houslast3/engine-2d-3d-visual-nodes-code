// file: engine/geometry/GeometryUtils.js
// Utilitários de manipulação, fusão, transformação e importação OBJ/glTF simplificada.

import { Mesh } from './Mesh.js';
import { Vector3 } from '../math/Vector3.js';

export const GeometryUtils = {
  merge(meshes) {
    const pos = [], norm = [], uv = [], idx = [];
    let offset = 0;
    for (const m of meshes) {
      for (let i = 0; i < m.positions.length; i++) pos.push(m.positions[i]);
      for (let i = 0; i < m.normals.length; i++) norm.push(m.normals[i]);
      for (let i = 0; i < m.uvs.length; i++) uv.push(m.uvs[i]);
      if (m.indices) {
        for (let i = 0; i < m.indices.length; i++) idx.push(m.indices[i] + offset);
      } else {
        for (let i = 0; i < m.vertexCount; i++) idx.push(i + offset);
      }
      offset += m.vertexCount;
    }
    return new Mesh({ kind: 'merged', positions: pos, normals: norm, uvs: uv, indices: idx });
  },

  transform(mesh, matrix) {
    const out = mesh.clone();
    const v = new Vector3();
    for (let i = 0; i < out.positions.length; i += 3) {
      v.set(out.positions[i], out.positions[i + 1], out.positions[i + 2]).applyMatrix4(matrix);
      out.positions[i] = v.x;
      out.positions[i + 1] = v.y;
      out.positions[i + 2] = v.z;
    }
    out.computeNormals();
    out.computeBoundingBox();
    return out;
  },

  fromOBJ(text) {
    const v = [], positions = [], indices = [];
    const lines = String(text || '').split(/\r?\n/);
    for (const line of lines) {
      const parts = line.trim().split(/\s+/);
      if (parts[0] === 'v' && parts.length >= 4) {
        v.push(parseFloat(parts[1]), parseFloat(parts[2]), parseFloat(parts[3]));
      } else if (parts[0] === 'f' && parts.length >= 4) {
        const face = parts.slice(1).map((tok) => parseInt(tok.split('/')[0], 10) - 1);
        for (let i = 1; i < face.length - 1; i++) {
          indices.push(face[0], face[i], face[i + 1]);
        }
      }
    }
    positions.push(...v);
    return new Mesh({ kind: 'obj', positions, indices });
  }
};

export default GeometryUtils;
