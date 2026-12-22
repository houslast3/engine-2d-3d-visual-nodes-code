// file: engine/animation/Animator.js
// Controlador de estados de animação (itens 331–344).

export class Animator {
  constructor(mixer = null) {
    this.mixer = mixer;
    this.clips = new Map();
    this.current = null;
    this.playing = false;
    this.speed = 1;
    this.loop = true;
    this.weight = 1;
    this._finishedCbs = [];
    this._eventCbs = new Map();
  }

  static create(mixer = null) { return new Animator(mixer); }
  addClip(clip, name) { this.clips.set(name || clip.name, clip); return this; }
  play(name) { if (this.clips.has(name)) { this.current = name; this.playing = true; } return this; }
  pause() { this.playing = false; return this; }
  stop() { this.playing = false; this.current = null; return this; }
  resume() { this.playing = true; return this; }
  setSpeed(s) { this.speed = s; return this; }
  setLoop(b) { this.loop = Boolean(b); return this; }
  setWeight(w) { this.weight = w; return this; }
  crossFade(_from, to, _dur = 0.25) { return this.play(to); }
  getCurrent() { return this.current; }
  isPlaying() { return this.playing; }
  onFinished(fn) { this._finishedCbs.push(fn); return this; }
  onEvent(name, fn) { this._eventCbs.set(name, fn); return this; }
}

export default Animator;
