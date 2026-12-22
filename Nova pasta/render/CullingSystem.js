// file: engine/render/CullingSystem.js
// Frustum culling hierárquico baseado em AABB.

import { Frustum } from '../math/Frustum.js';
import { AABB } from '../math/AABB.js';
import { Vector3 } from '../math/Vector3.js';

export class CullingSystem {
  constructor() {
    this.enabled = true;
    this.culledCount = 0;
  }

  filterVisible(nodes, camera) {
    this.culledCount = 0;
    if (!this.enabled || !camera) return nodes;
    const frustum = Frustum.fromCamera(camera);
    const visible = [];
    for (const n of nodes) {
      if (!n.visible || !n.mesh) continue;
      const bb = n.mesh.boundingBox;
      if (!bb) {
        visible.push(n);
        continue;
      }
      const pos = n.getWorldPosition();
      const s = n.scale;
      const half = bb.getSize().mul(0.5);
      const hx = Math.abs(half.x * s.x) + 1;
      const hy = Math.abs(half.y * s.y) + 1;
      const hz = Math.abs(half.z * s.z) + 1;
      const worldBox = new AABB(
        new Vector3(pos.x - hx, pos.y - hy, pos.z - hz),
        new Vector3(pos.x + hx, pos.y + hy, pos.z + hz)
      );
      if (Frustum.containsAABB(frustum, worldBox)) {
        visible.push(n);
      } else {
        this.culledCount++;
      }
    }
    return visible;
  }
}

export default CullingSystem;
