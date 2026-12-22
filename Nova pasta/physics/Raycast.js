// file: engine/physics/Raycast.js
// Lançamento de raios no mundo físico (itens 307–309).

import { Ray } from '../math/Ray.js';
import { Vector3 } from '../math/Vector3.js';

export const Raycast = {
  _world: null,
  bindWorld(world) { this._world = world; },

  cast(origin, dir, maxDist = 100) {
    const hits = this.castAll(origin, dir, maxDist);
    return hits[0] || null;
  },

  castAll(origin, dir, maxDist = 100) {
    const ray = new Ray(
      new Vector3(origin.x ?? origin[0], origin.y ?? origin[1], origin.z ?? origin[2]),
      new Vector3(dir.x ?? dir[0], dir.y ?? dir[1], dir.z ?? dir[2])
    );
    const hits = [];
    const bodies = this._world?.bodies || [];
    for (const rb of bodies) {
      const col = rb.node?.collider;
      if (!col) continue;
      const hit = Ray.intersectAABB(ray, col.getWorldAABB());
      if (hit && hit.t <= maxDist) {
        hits.push({ node: rb.node, rigidbody: rb, distance: hit.t, point: hit.point });
      }
    }
    hits.sort((a, b) => a.distance - b.distance);
    return hits;
  },

  fromScreen(x, y, camera, width = 800, height = 450) {
    const ray = Ray.fromScreen(x, y, camera, width, height);
    return this.cast(ray.origin, ray.direction, 500);
  }
};

export default Raycast;
