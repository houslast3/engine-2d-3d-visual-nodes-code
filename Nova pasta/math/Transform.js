// file: engine/math/Transform.js
// Estrutura base de transformação local/global.

import { Vector3 } from './Vector3.js';
import { Matrix4 } from './Matrix4.js';

export class Transform {
  constructor() {
    this.position = new Vector3(0, 0, 0);
    this.rotation = new Vector3(0, 0, 0); // Euler em radianos
    this.scale = new Vector3(1, 1, 1);
    this.localMatrix = new Matrix4();
    this.worldMatrix = new Matrix4();
    this.dirty = true;
  }

  setPosition(x, y, z = 0) {
    this.position.set(x, y, z);
    this.dirty = true;
    return this;
  }

  setRotation(x, y, z = 0) {
    this.rotation.set(x, y, z);
    this.dirty = true;
    return this;
  }

  setScale(x, y = x, z = x) {
    this.scale.set(x, y, z);
    this.dirty = true;
    return this;
  }

  updateMatrix(parentWorld = null) {
    if (this.dirty) {
      this.localMatrix = Matrix4.compose(this.position, this.rotation, this.scale);
      this.dirty = false;
    }
    if (parentWorld) {
      this.worldMatrix = Matrix4.multiply(parentWorld, this.localMatrix);
    } else {
      this.worldMatrix.copy(this.localMatrix);
    }
    return this.worldMatrix;
  }
}

export default Transform;
