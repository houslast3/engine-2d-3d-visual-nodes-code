// file: engine/scene/Transform2D.js
// Transformação 2D para entidades do Renderer2D.

export class Transform2D {
  constructor(x = 0, y = 0, rotation = 0, sx = 1, sy = 1) {
    this.x = x;
    this.y = y;
    this.rotation = rotation;
    this.sx = sx;
    this.sy = sy;
  }

  setPosition(x, y) { this.x = x; this.y = y; return this; }
  setRotation(r) { this.rotation = r; return this; }
  setScale(sx, sy = sx) { this.sx = sx; this.sy = sy; return this; }
}

export default Transform2D;
