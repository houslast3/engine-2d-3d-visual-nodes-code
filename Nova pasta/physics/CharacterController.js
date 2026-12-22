// file: engine/physics/CharacterController.js
// Controlador de personagem 3D com coyote time e detecção de chão (itens 310–317).

export class CharacterController {
  constructor() {
    this.type = 'CharacterController';
    this.speed = 6.5;
    this.jumpHeight = 2.6;
    this.stepOffset = 0.35;
    this.slopeLimit = 45;
    this.grounded = false;
    this.coyoteTime = 0.14;
    this._coyoteTimer = 0;
    this.node = null;
  }

  static create() { return new CharacterController(); }
  setSpeed(s) { this.speed = s; return this; }
  setJumpHeight(h) { this.jumpHeight = h; return this; }
  setStepOffset(o) { this.stepOffset = o; return this; }
  setSlopeLimit(d) { this.slopeLimit = d; return this; }
  isGrounded() { return this.grounded; }

  move(dir, dt) {
    if (!this.node) return this;
    const dx = (dir.x ?? dir[0] ?? 0) * this.speed * dt;
    const dz = (dir.z ?? dir[2] ?? 0) * this.speed * dt;
    this.node.translate(dx, 0, dz);
    return this;
  }

  jump(gravity = 22) {
    if (this.grounded || this._coyoteTimer > 0) {
      const vy = Math.sqrt(2 * gravity * this.jumpHeight);
      if (this.node?.rigidbody) this.node.rigidbody.velocity.y = vy;
      this.grounded = false;
      this._coyoteTimer = 0;
      return true;
    }
    return false;
  }

  updateCoyote(dt) {
    if (this.grounded) this._coyoteTimer = this.coyoteTime;
    else this._coyoteTimer = Math.max(0, this._coyoteTimer - dt);
  }
}

export default CharacterController;
