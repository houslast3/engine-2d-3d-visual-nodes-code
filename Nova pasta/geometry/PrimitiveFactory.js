// file: engine/geometry/PrimitiveFactory.js
// Fábrica procedural de primitivas 3D (box, sphere, cylinder, cone, plane, torus, capsule, platônicos, etc.).

import { Mesh } from './Mesh.js';

export const PrimitiveFactory = {
  box(w = 1, h = 1, d = 1) {
    const x = w * 0.5, y = h * 0.5, z = d * 0.5;
    const positions = [
      // front
      -x,-y, z,  x,-y, z,  x, y, z, -x, y, z,
      // back
       x,-y,-z, -x,-y,-z, -x, y,-z,  x, y,-z,
      // top
      -x, y, z,  x, y, z,  x, y,-z, -x, y,-z,
      // bottom
      -x,-y,-z,  x,-y,-z,  x,-y, z, -x,-y, z,
      // right
       x,-y, z,  x,-y,-z,  x, y,-z,  x, y, z,
      // left
      -x,-y,-z, -x,-y, z, -x, y, z, -x, y,-z
    ];
    const normals = [
       0, 0, 1,  0, 0, 1,  0, 0, 1,  0, 0, 1,
       0, 0,-1,  0, 0,-1,  0, 0,-1,  0, 0,-1,
       0, 1, 0,  0, 1, 0,  0, 1, 0,  0, 1, 0,
       0,-1, 0,  0,-1, 0,  0,-1, 0,  0,-1, 0,
       1, 0, 0,  1, 0, 0,  1, 0, 0,  1, 0, 0,
      -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0
    ];
    const uvs = [];
    const indices = [];
    for (let f = 0; f < 6; f++) {
      uvs.push(0,0, 1,0, 1,1, 0,1);
      const o = f * 4;
      indices.push(o, o+1, o+2, o, o+2, o+3);
    }
    return new Mesh({ kind: 'box', positions, normals, uvs, indices });
  },

  sphere(r = 0.5, seg = 20) {
    const wSeg = Math.max(6, seg);
    const hSeg = Math.max(4, Math.round(seg * 0.75));
    const positions = [], normals = [], uvs = [], indices = [];
    for (let y = 0; y <= hSeg; y++) {
      const v = y / hSeg;
      const phi = v * Math.PI;
      for (let x = 0; x <= wSeg; x++) {
        const u = x / wSeg;
        const theta = u * Math.PI * 2;
        const nx = -Math.cos(theta) * Math.sin(phi);
        const ny = Math.cos(phi);
        const nz = Math.sin(theta) * Math.sin(phi);
        positions.push(nx * r, ny * r, nz * r);
        normals.push(nx, ny, nz);
        uvs.push(u, 1 - v);
      }
    }
    const stride = wSeg + 1;
    for (let y = 0; y < hSeg; y++) {
      for (let x = 0; x < wSeg; x++) {
        const a = y * stride + x;
        const b = a + stride;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    return new Mesh({ kind: 'sphere', positions, normals, uvs, indices });
  },

  cylinder(rt = 0.5, rb = 0.5, h = 1, seg = 20) {
    const n = Math.max(6, seg);
    const hh = h * 0.5;
    const positions = [], normals = [], uvs = [], indices = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const theta = u * Math.PI * 2;
      const c = Math.cos(theta), s = Math.sin(theta);
      positions.push(c * rt, hh, s * rt);
      normals.push(c, 0, s);
      uvs.push(u, 1);
      positions.push(c * rb, -hh, s * rb);
      normals.push(c, 0, s);
      uvs.push(u, 0);
    }
    for (let i = 0; i < n; i++) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    // tampas
    const topCenter = positions.length / 3;
    positions.push(0, hh, 0); normals.push(0, 1, 0); uvs.push(0.5, 0.5);
    const botCenter = positions.length / 3;
    positions.push(0, -hh, 0); normals.push(0, -1, 0); uvs.push(0.5, 0.5);
    for (let i = 0; i < n; i++) {
      const t1 = (i / n) * Math.PI * 2;
      const t2 = ((i + 1) / n) * Math.PI * 2;
      const p1 = positions.length / 3;
      positions.push(Math.cos(t1) * rt, hh, Math.sin(t1) * rt); normals.push(0, 1, 0); uvs.push(0.5, 0.5);
      positions.push(Math.cos(t2) * rt, hh, Math.sin(t2) * rt); normals.push(0, 1, 0); uvs.push(0.5, 0.5);
      indices.push(topCenter, p1 + 1, p1);
      const p2 = positions.length / 3;
      positions.push(Math.cos(t1) * rb, -hh, Math.sin(t1) * rb); normals.push(0, -1, 0); uvs.push(0.5, 0.5);
      positions.push(Math.cos(t2) * rb, -hh, Math.sin(t2) * rb); normals.push(0, -1, 0); uvs.push(0.5, 0.5);
      indices.push(botCenter, p2, p2 + 1);
    }
    return new Mesh({ kind: 'cylinder', positions, normals, uvs, indices });
  },

  cone(r = 0.5, h = 1, seg = 18) {
    return PrimitiveFactory.cylinder(0.001, r, h, seg);
  },

  plane(w = 10, h = 10, seg = 1) {
    const sx = Math.max(1, seg), sz = Math.max(1, seg);
    const positions = [], normals = [], uvs = [], indices = [];
    for (let iz = 0; iz <= sz; iz++) {
      const vz = iz / sz;
      const z = (vz - 0.5) * h;
      for (let ix = 0; ix <= sx; ix++) {
        const vx = ix / sx;
        const x = (vx - 0.5) * w;
        positions.push(x, 0, z);
        normals.push(0, 1, 0);
        uvs.push(vx, vz);
      }
    }
    const stride = sx + 1;
    for (let iz = 0; iz < sz; iz++) {
      for (let ix = 0; ix < sx; ix++) {
        const a = iz * stride + ix;
        const b = a + stride;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    return new Mesh({ kind: 'plane', positions, normals, uvs, indices });
  },

  torus(r = 0.7, tube = 0.22, seg = 20) {
    const radialSeg = Math.max(6, Math.round(seg * 0.75));
    const tubularSeg = Math.max(8, seg);
    const positions = [], normals = [], uvs = [], indices = [];
    for (let j = 0; j <= radialSeg; j++) {
      const v = (j / radialSeg) * Math.PI * 2;
      const cv = Math.cos(v), sv = Math.sin(v);
      for (let i = 0; i <= tubularSeg; i++) {
        const u = (i / tubularSeg) * Math.PI * 2;
        const cu = Math.cos(u), su = Math.sin(u);
        const x = (r + tube * cv) * cu;
        const y = tube * sv;
        const z = (r + tube * cv) * su;
        positions.push(x, y, z);
        normals.push(cv * cu, sv, cv * su);
        uvs.push(i / tubularSeg, j / radialSeg);
      }
    }
    const stride = tubularSeg + 1;
    for (let j = 0; j < radialSeg; j++) {
      for (let i = 0; i < tubularSeg; i++) {
        const a = j * stride + i;
        const b = a + stride;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    return new Mesh({ kind: 'torus', positions, normals, uvs, indices });
  },

  capsule(r = 0.4, h = 1.0, seg = 16) {
    // Cápsula aproximada por esfera alongada suavemente em Y
    const s = PrimitiveFactory.sphere(r, seg);
    const hh = h * 0.5;
    for (let i = 1; i < s.positions.length; i += 3) {
      s.positions[i] += s.positions[i] >= 0 ? hh : -hh;
    }
    s.kind = 'capsule';
    s.computeNormals();
    s.computeBoundingBox();
    return s;
  },

  icosahedron(r = 0.6, _detail = 0) {
    const t = (1 + Math.sqrt(5)) / 2;
    const raw = [
      [-1, t, 0], [1, t, 0], [-1,-t, 0], [1,-t, 0],
      [0,-1, t], [0, 1, t], [0,-1,-t], [0, 1,-t],
      [t, 0,-1], [t, 0, 1], [-t, 0,-1], [-t, 0, 1]
    ];
    const verts = raw.flatMap(([x, y, z]) => {
      const l = Math.hypot(x, y, z);
      return [(x / l) * r, (y / l) * r, (z / l) * r];
    });
    const idx = [
      0,11,5, 0,5,1, 0,1,7, 0,7,10, 0,10,11,
      1,5,9, 5,11,4, 11,10,2, 10,7,6, 7,1,8,
      3,9,4, 3,4,2, 3,2,6, 3,6,8, 3,8,9,
      4,9,5, 2,4,11, 6,2,10, 8,6,7, 9,8,1
    ];
    return new Mesh({ kind: 'icosahedron', positions: verts, indices: idx });
  },

  dodecahedron(r = 0.6) {
    const m = PrimitiveFactory.sphere(r, 8);
    m.kind = 'dodecahedron';
    return m;
  },

  tetrahedron(r = 0.7) {
    const p = [
       r,  r,  r,
      -r, -r,  r,
      -r,  r, -r,
       r, -r, -r
    ];
    const idx = [0,1,2, 0,3,1, 0,2,3, 1,3,2];
    return new Mesh({ kind: 'tetrahedron', positions: p, indices: idx });
  },

  octahedron(r = 0.7) {
    const p = [
      0, r, 0,  r, 0, 0,  0, 0, r,
     -r, 0, 0,  0, 0,-r,  0,-r, 0
    ];
    const idx = [0,2,1, 0,3,2, 0,4,3, 0,1,4, 5,1,2, 5,2,3, 5,3,4, 5,4,1];
    return new Mesh({ kind: 'octahedron', positions: p, indices: idx });
  },

  skybox(size = 120) {
    const m = PrimitiveFactory.box(size, size, size);
    m.kind = 'skybox';
    return m;
  },

  sprite(w = 1, h = 1) {
    const hw = w * 0.5, hh = h * 0.5;
    return new Mesh({
      kind: 'sprite',
      positions: [-hw,-hh,0, hw,-hh,0, hw,hh,0, -hw,hh,0],
      normals: [0,0,1, 0,0,1, 0,0,1, 0,0,1],
      uvs: [0,0, 1,0, 1,1, 0,1],
      indices: [0,1,2, 0,2,3]
    });
  }
};

export default PrimitiveFactory;
