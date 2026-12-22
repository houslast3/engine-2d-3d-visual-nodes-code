// file: engine/audio/AudioListener.js
// Ouvinte posicional 3D para WebAudio.

export class AudioListener {
  constructor(ctx = null) {
    this.ctx = ctx;
    this.node = null;
  }
  attach(node) { this.node = node; }
}

export default AudioListener;
