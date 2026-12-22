// file: engine/draw2d/Draw3D.js
// Funções de desenho 3D via script (itens 121–130 do catálogo §7).

import { Node } from '../scene/Node.js';
import { PrimitiveFactory } from '../geometry/PrimitiveFactory.js';
import { Material } from '../render/MaterialLib.js';
import { MeshBuilder } from '../geometry/MeshBuilder.js';

export function createDraw3D(getScene = () => null) {
  const spawn = (name, mesh, pos, color = '#4f8cff', wireframe = false) => {
    const n = new Node('Mesh', name);
    n.mesh = mesh;
    n.material = wireframe ? Material.wireframe({ color }) : Material.standard({ color });
    if (pos) n.setPosition(pos.x ?? pos[0] ?? 0, pos.y ?? pos[1] ?? 0, pos.z ?? pos[2] ?? 0);
    getScene()?.add(n);
    return n;
  };

  return {
    line(a = [0,0,0], b = [1,1,1], color = '#4f8cff') {
      return spawn('Draw3D_Line', MeshBuilder.lines([a, b]), [0,0,0], color, true);
    },
    polyline(points = [], color = '#4f8cff') {
      return spawn('Draw3D_Polyline', MeshBuilder.lines(points), [0,0,0], color, true);
    },
    triangle(a = [0,0,0], b = [1,0,0], c = [0,1,0], color = '#7c5cff', fill = true) {
      const m = MeshBuilder.extrude([a, b, c], 0.02);
      return spawn('Draw3D_Triangle', m, [0,0,0], color, !fill);
    },
    quad(a = [0,0,0], b = [1,0,0], c = [1,1,0], d = [0,1,0], color = '#38bdf8', fill = true) {
      const m = MeshBuilder.extrude([a, b, c, d], 0.02);
      return spawn('Draw3D_Quad', m, [0,0,0], color, !fill);
    },
    box(pos = [0,0,0], size = [1,1,1], color = '#4f8cff', wireframe = false) {
      const sx = size.x ?? size[0] ?? 1, sy = size.y ?? size[1] ?? 1, sz = size.z ?? size[2] ?? 1;
      return spawn('Draw3D_Box', PrimitiveFactory.box(sx, sy, sz), pos, color, wireframe);
    },
    sphere(pos = [0,0,0], r = 0.5, color = '#7c5cff', wireframe = false) {
      return spawn('Draw3D_Sphere', PrimitiveFactory.sphere(r, 16), pos, color, wireframe);
    },
    cylinder(pos = [0,0,0], r = 0.4, h = 1.2, color = '#2ecc71') {
      return spawn('Draw3D_Cylinder', PrimitiveFactory.cylinder(r, r, h, 16), pos, color, false);
    },
    cone(pos = [0,0,0], r = 0.5, h = 1.2, color = '#f1c40f') {
      return spawn('Draw3D_Cone', PrimitiveFactory.cone(r, h, 16), pos, color, false);
    },
    arrow(origin = [0,0,0], dir = [0,1,0], len = 1.5, color = '#e74c3c') {
      const end = [
        (origin.x ?? origin[0]) + (dir.x ?? dir[0]) * len,
        (origin.y ?? origin[1]) + (dir.y ?? dir[1]) * len,
        (origin.z ?? origin[2]) + (dir.z ?? dir[2]) * len
      ];
      return spawn('Draw3D_Arrow', MeshBuilder.lines([origin, end]), [0,0,0], color, true);
    },
    grid(center = [0,0,0], size = 10, step = 1, color = '#2a3042') {
      const pts = [];
      const h = size / 2;
      for (let i = -h; i <= h; i += step) {
        pts.push([i, 0, -h], [i, 0, h], [-h, 0, i], [h, 0, i]);
      }
      return spawn('Draw3D_Grid', MeshBuilder.lines(pts), center, color, true);
    }
  };
}

export const Draw3D = createDraw3D();
export default Draw3D;
