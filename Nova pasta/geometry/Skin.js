// file: engine/geometry/Skin.js
// Definição de skinning esquelético.

export class Skin {
  constructor(joints = [], inverseBindMatrices = []) {
    this.joints = joints;
    this.inverseBindMatrices = inverseBindMatrices;
  }
}

export default Skin;
