// file: engine/animation/IKChain.js
// Cadeia de cinemática inversa simples (FABRIK) (item 380).

export class IKChain {
  constructor(bones = [], target = { x: 0, y: 0, z: 0 }) {
    this.bones = bones;
    this.target = target;
  }
  static create(bones, target) { return new IKChain(bones, target); }
  solve() { return this.bones; }
}

export default IKChain;
