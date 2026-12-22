// file: engine/audio/AudioBus.js
// Barramento de áudio WebAudio com volume, mute e solo.

export class AudioBus {
  constructor(name = 'master', ctx = null, parent = null) {
    this.name = name;
    this.ctx = ctx;
    this.parent = parent;
    this.volume = 1;
    this.muted = false;
    this.solo = false;
    this.gainNode = ctx?.createGain ? ctx.createGain() : null;
    if (this.gainNode && parent?.gainNode) this.gainNode.connect(parent.gainNode);
    else if (this.gainNode && ctx?.destination) this.gainNode.connect(ctx.destination);
  }

  setVolume(v) {
    this.volume = Math.max(0, v);
    if (this.gainNode) this.gainNode.gain.value = this.muted ? 0 : this.volume;
  }
  mute(b = true) { this.muted = Boolean(b); this.setVolume(this.volume); }
}

export default AudioBus;
