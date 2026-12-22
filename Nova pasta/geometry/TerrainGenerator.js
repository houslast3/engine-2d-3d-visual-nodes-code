// file: engine/geometry/TerrainGenerator.js
// Gerador procedural de terrenos e superfícies de água.

import { Mesh } from './Mesh.js';
import { Noise } from '../math/Noise.js';

export const TerrainGenerator = {
  terrain(width = 20, depth = 20, heightFn = null, seg = 24) {
    const fn = heightFn || ((x, z) => Noise.fbm(x * 0.12, z * 0.12, 0, 4) * 2.5);
    const positions = [], uvs = [], indices = [];
    for (let iz = 0; iz <= seg; iz++) {
      const vz = iz / seg;
      const z = (vz - 0.5) * depth;
      for (let ix = 0; ix <= seg; ix++) {
        const vx = ix / seg;
        const x = (vx - 0.5) * width;
        positions.push(x, fn(x, z), z);
        uvs.push(vx, vz);
      }
    }
    const stride = seg + 1;
    for (let iz = 0; iz < seg; iz++) {
      for (let ix = 0; ix < seg; ix++) {
        const a = iz * stride + ix;
        const b = a + stride;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    return new Mesh({ kind: 'terrain', positions, uvs, indices });
  },

  water(w = 20, h = 20, seg = 16) {
    const m = TerrainGenerator.terrain(w, h, (x, z) => Math.sin(x * 0.6) * Math.cos(z * 0.6) * 0.12, seg);
    m.kind = 'water';
    return m;
  }
};

export default TerrainGenerator;
