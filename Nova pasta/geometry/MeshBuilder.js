// file: engine/geometry/MeshBuilder.js
// Construtor de malhas procedurais extras (extrude, lathe, tube, ribbon, lines, points, text3D).

import { Mesh } from './Mesh.js';
import { PrimitiveFactory } from './PrimitiveFactory.js';

export const MeshBuilder = {
  extrude(shape, depth = 1) {
    if (!shape || shape.length < 3) return PrimitiveFactory.box(1, 1, depth);
    const pos = [], idx = [];
    const n = shape.length;
    const hz = depth * 0.5;
    for (const p of shape) pos.push(p.x ?? p[0], p.y ?? p[1], hz);
    for (const p of shape) pos.push(p.x ?? p[0], p.y ?? p[1], -hz);
    for (let i = 1; i < n - 1; i++) {
      idx.push(0, i, i + 1);
      idx.push(n, n + i + 1, n + i);
    }
    for (let i = 0; i < n; i++) {
      const next = (i + 1) % n;
      idx.push(i, next, n + next, i, n + next, n + i);
    }
    return new Mesh({ kind: 'extrude', positions: pos, indices: idx });
  },

  lathe(profile, seg = 16) {
    const pts = profile?.length ? profile : [[0.2, -0.5], [0.5, 0], [0.2, 0.5]];
    const pos = [], idx = [];
    for (let s = 0; s <= seg; s++) {
      const ang = (s / seg) * Math.PI * 2;
      const c = Math.cos(ang), sn = Math.sin(ang);
      for (const p of pts) {
        const r = p.x ?? p[0];
        const y = p.y ?? p[1];
        pos.push(r * c, y, r * sn);
      }
    }
    const stride = pts.length;
    for (let s = 0; s < seg; s++) {
      for (let i = 0; i < stride - 1; i++) {
        const a = s * stride + i;
        const b = a + stride;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    return new Mesh({ kind: 'lathe', positions: pos, indices: idx });
  },

  tube(path, radius = 0.15, seg = 8) {
    if (!path || path.length < 2) return PrimitiveFactory.cylinder(radius, radius, 1, seg);
    const pos = [], idx = [];
    for (const p of path) {
      for (let i = 0; i < seg; i++) {
        const a = (i / seg) * Math.PI * 2;
        pos.push((p.x ?? p[0]) + Math.cos(a) * radius, (p.y ?? p[1]) + Math.sin(a) * radius, p.z ?? p[2] ?? 0);
      }
    }
    for (let r = 0; r < path.length - 1; r++) {
      for (let i = 0; i < seg; i++) {
        const ni = (i + 1) % seg;
        const a = r * seg + i, b = a + seg;
        idx.push(a, b, r * seg + ni, b, (r + 1) * seg + ni, r * seg + ni);
      }
    }
    return new Mesh({ kind: 'tube', positions: pos, indices: idx });
  },

  ribbon(path, width = 0.5) {
    const pos = [], idx = [];
    const hw = width * 0.5;
    for (const p of path || [[0,0,0],[1,0,0]]) {
      const x = p.x ?? p[0], y = p.y ?? p[1], z = p.z ?? p[2] ?? 0;
      pos.push(x, y, z - hw, x, y, z + hw);
    }
    for (let i = 0; i < (path?.length || 2) - 1; i++) {
      const o = i * 2;
      idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
    }
    return new Mesh({ kind: 'ribbon', positions: pos, indices: idx });
  },

  lines(points) {
    const pos = [];
    for (const p of points || []) pos.push(p.x ?? p[0], p.y ?? p[1], p.z ?? p[2] ?? 0);
    const m = new Mesh({ kind: 'lines', positions: pos });
    m.setDrawMode('LINES');
    return m;
  },

  points(positions, size = 4) {
    const flat = [];
    for (const p of positions || []) {
      if (typeof p === 'number') flat.push(p);
      else flat.push(p.x ?? p[0], p.y ?? p[1], p.z ?? p[2] ?? 0);
    }
    const m = new Mesh({ kind: 'points', positions: flat });
    m.setDrawMode('POINTS');
    m.pointSize = size;
    return m;
  },

  text3D(text, _font = 'Inter', size = 1) {
    const w = Math.max(0.5, String(text || '').length * size * 0.55);
    const m = PrimitiveFactory.sprite(w, size);
    m.kind = 'text3D';
    m.text = text;
    return m;
  }
};

export default MeshBuilder;
