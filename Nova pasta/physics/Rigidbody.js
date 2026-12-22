// file: engine/physics/Rigidbody.js
// Corpo rígido 3D (itens 277–291).

import { Vector3 } from '../math/Vector3.js';

export class Rigidbody {
  constructor(mass = 1) {
    this.type = 'Rigidbody';
    this.mass = mass;
    this.invMass = mass > 0 ? 1 / mass : 0;
    this.dynamic = mass > 0;
    this.kinematic = false;
    this.velocity = new Vector3();
    this.angularVelocity = new Vector3();
    this.forces = new Vector3();
    this.linearDamping = 0.02;
    this.angularDamping = 0.05;
    this.gravityScale = 1;
    this.friction = 0.4;
    this.restitution = 0.15;
    this.sleeping = false;
    this.node = null;
  }

  static create(mass = 1) { return new Rigidbody(mass); }
  setDynamic(bool) { this.dynamic = Boolean(bool); if (this.dynamic && this.mass <= 0) this.setMass(1); return this; }
  setKinematic(bool) { this.kinematic = Boolean(bool); return this; }
  setVelocity(v) { this.velocity.set(v.x ?? v[0] ?? 0, v.y ?? v[1] ?? 0, v.z ?? v[2] ?? 0); return this; }
  getVelocity() { return this.velocity.clone(); }
  addForce(f) {
    this.forces.x += f.x ?? f[0] ?? 0;
    this.forces.y += f.y ?? f[1] ?? 0;
    this.forces.z += f.z ?? f[2] ?? 0;
    this.sleeping = false;
    return this;
  }
  addImpulse(i) {
    if (!this.dynamic || this.kinematic) return this;
    this.velocity.x += (i.x ?? i[0] ?? 0) * this.invMass;
    this.velocity.y += (i.y ?? i[1] ?? 0) * this.invMass;
    this.velocity.z += (i.z ?? i[2] ?? 0) * this.invMass;
    this.sleeping = false;
    return this;
  }
  setAngularVelocity(w) { this.angularVelocity.set(w.x ?? w[0] ?? 0, w.y ?? w[1] ?? 0, w.z ?? w[2] ?? 0); return this; }
  setDamping(lin, ang) { this.linearDamping = lin; this.angularDamping = ang; return this; }
  setGravityScale(s) { this.gravityScale = s; return this; }
  setMass(m) { this.mass = Math.max(0, m); this.invMass = this.mass > 0 ? 1 / this.mass : 0; return this; }
  setFriction(f) { this.friction = f; return this; }
  setRestitution(r) { this.restitution = r; return this; }
  sleep() { this.sleeping = true; return this; }
  wake() { this.sleeping = false; return this; }
  serialize() { return { mass: this.mass, dynamic: this.dynamic, kinematic: this.kinematic }; }
}

export default Rigidbody;
