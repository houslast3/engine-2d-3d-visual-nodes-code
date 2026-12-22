// file: engine/animation/AnimationMixer.js
// Mixer de animação vinculado a um Node (itens 351–354).

export class AnimationMixer {
  constructor() {
    this.target = null;
    this.time = 0;
    this.clips = [];
  }

  static create() { return new AnimationMixer(); }
  bind(node) { this.target = node; return this; }
  unbind() { this.target = null; return this; }
  update(dt) { this.time += dt; return this; }
}

export default AnimationMixer;
