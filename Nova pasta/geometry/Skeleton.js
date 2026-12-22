// file: engine/geometry/Skeleton.js
// Hierarquia de ossos para animação esquelética.

export class Skeleton {
  constructor(bones = []) {
    this.bones = bones;
  }

  getBone(name) {
    return this.bones.find((b) => b.name === name) || null;
  }

  update() {
    for (const bone of this.bones) {
      if (typeof bone.updateWorldMatrix === 'function') {
        bone.updateWorldMatrix(false);
      }
    }
  }
}

export default Skeleton;
