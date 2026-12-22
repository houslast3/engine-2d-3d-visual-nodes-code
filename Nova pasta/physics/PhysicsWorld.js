// file: engine/physics/PhysicsWorld.js
// Mundo de física 3D com gravidade, resolução AABB e queries espaciais (itens 271–276, 318–322).

import { Vector3 } from '../math/Vector3.js';
import { AABB } from '../math/AABB.js';
import { Raycast } from './Raycast.js';

export class PhysicsWorld {
  constructor() {
    this.gravity = new Vector3(0, -22, 0);
    this.fixedHz = 60;
    this.bodies = [];
    this.constraints = [];
    Raycast.bindWorld(this);
  }

  static create() { return new PhysicsWorld(); }
  setGravity(x, y, z) { this.gravity.set(x, y, z); return this; }
  setFixedStep(hz) { this.fixedHz = hz; return this; }

  addRigidbody(rb) {
    if (rb && !this.bodies.includes(rb)) this.bodies.push(rb);
    return rb;
  }

  removeRigidbody(rb) {
    const idx = this.bodies.indexOf(rb);
    if (idx >= 0) this.bodies.splice(idx, 1);
  }

  step(dt) {
    const g = this.gravity;
    for (const rb of this.bodies) {
      if (!rb.dynamic || rb.kinematic || rb.sleeping || !rb.node) continue;
      rb.velocity.x += (g.x * rb.gravityScale + rb.forces.x * rb.invMass) * dt;
      rb.velocity.y += (g.y * rb.gravityScale + rb.forces.y * rb.invMass) * dt;
      rb.velocity.z += (g.z * rb.gravityScale + rb.forces.z * rb.invMass) * dt;
      rb.forces.set(0, 0, 0);

      const damp = Math.max(0, 1 - rb.linearDamping * dt);
      rb.velocity.mul(damp);

      rb.node.position.x += rb.velocity.x * dt;
      rb.node.position.y += rb.velocity.y * dt;
      rb.node.position.z += rb.velocity.z * dt;
      rb.node.transform.dirty = true;
    }

    // Resolução simples AABB entre dinâmicos e estáticos
    for (let i = 0; i < this.bodies.length; i++) {
      const a = this.bodies[i];
      if (!a.node?.collider || !a.dynamic) continue;
      const boxA = a.node.collider.getWorldAABB();
      for (let j = 0; j < this.bodies.length; j++) {
        if (i === j) continue;
        const b = this.bodies[j];
        if (!b.node?.collider) continue;
        const boxB = b.node.collider.getWorldAABB();
        if (!AABB.intersects(boxA, boxB)) continue;
        if (a.node.collider.isTrigger || b.node.collider.isTrigger) {
          for (const fn of a.node.collider._onEnter) fn(b.node);
          continue;
        }
        const ox = Math.min(boxA.max.x, boxB.max.x) - Math.max(boxA.min.x, boxB.min.x);
        const oy = Math.min(boxA.max.y, boxB.max.y) - Math.max(boxA.min.y, boxB.min.y);
        const oz = Math.min(boxA.max.z, boxB.max.z) - Math.max(boxA.min.z, boxB.min.z);
        if (oy <= ox && oy <= oz) {
          const dir = a.node.position.y >= b.node.position.y ? 1 : -1;
          a.node.position.y += oy * dir;
          if ((dir > 0 && a.velocity.y < 0) || (dir < 0 && a.velocity.y > 0)) a.velocity.y = 0;
        } else if (ox <= oz) {
          const dir = a.node.position.x >= b.node.position.x ? 1 : -1;
          a.node.position.x += ox * dir;
          a.velocity.x = 0;
        } else {
          const dir = a.node.position.z >= b.node.position.z ? 1 : -1;
          a.node.position.z += oz * dir;
          a.velocity.z = 0;
        }
        a.node.transform.dirty = true;
      }
    }
  }

  overlapSphere(pos, r) {
    return this.bodies.filter((b) => b.node && Vector3.distance(b.node.position, pos) <= r).map((b) => b.node);
  }

  overlapBox(pos, size) {
    const query = AABB.fromCenterSize(pos, new Vector3(size.x ?? size[0], size.y ?? size[1], size.z ?? size[2]));
    return this.bodies.filter((b) => b.node?.collider && AABB.intersects(query, b.node.collider.getWorldAABB())).map((b) => b.node);
  }

  overlapCapsule(a, b, r) {
    const mid = Vector3.lerp(a, b, 0.5);
    return this.overlapSphere(mid, r + Vector3.distance(a, b) * 0.5);
  }

  explode(pos, radius, force) {
    for (const rb of this.bodies) {
      if (!rb.dynamic || !rb.node) continue;
      const d = Vector3.sub(rb.node.position, pos);
      const dist = d.length();
      if (dist > 0 && dist < radius) {
        const strength = (1 - dist / radius) * force;
        rb.addImpulse(Vector3.mul(d.normalize(), strength));
      }
    }
  }

  sweep(a, _b, dir, dist) {
    return Raycast.cast(a, dir, dist);
  }
}

export default PhysicsWorld;
