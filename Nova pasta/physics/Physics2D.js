// file: engine/physics/Physics2D.js
// Sistema de física 2D leve com AABB, círculos e raycast (itens 323–330).

export class Rigidbody2D {
  constructor(mass = 1) {
    this.mass = mass;
    this.dynamic = mass > 0;
    this.x = 0; this.y = 0;
    this.vx = 0; this.vy = 0;
    this.collider = null;
  }
  static create(mass = 1) { return new Rigidbody2D(mass); }
}

export class Collider2D {
  constructor(shape, params = {}) {
    this.shape = shape;
    this.w = params.w ?? 32;
    this.h = params.h ?? 32;
    this.r = params.r ?? 16;
    this.points = params.points || [];
  }
  static box(w, h) { return new Collider2D('box', { w, h }); }
  static circle(r) { return new Collider2D('circle', { r }); }
  static polygon(points) { return new Collider2D('polygon', { points }); }
}

export class Physics2D {
  constructor() {
    this.gravity = { x: 0, y: 1200 };
    this.bodies = [];
  }

  static create() { return new Physics2D(); }
  setGravity(x, y) { this.gravity.x = x; this.gravity.y = y; return this; }

  add(body) { this.bodies.push(body); return body; }

  step(dt) {
    for (const b of this.bodies) {
      if (!b.dynamic) continue;
      b.vx += this.gravity.x * dt;
      b.vy += this.gravity.y * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    }
  }

  static aabbOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  raycast(origin, dir, dist = 500) {
    const endX = origin.x + dir.x * dist;
    const endY = origin.y + dir.y * dist;
    for (const b of this.bodies) {
      if (!b.collider) continue;
      const box = { x: b.x, y: b.y, w: b.collider.w, h: b.collider.h };
      if (Math.min(origin.x, endX) <= box.x + box.w && Math.max(origin.x, endX) >= box.x &&
          Math.min(origin.y, endY) <= box.y + box.h && Math.max(origin.y, endY) >= box.y) {
        return { body: b, x: box.x, y: box.y };
      }
    }
    return null;
  }
}

export default Physics2D;
