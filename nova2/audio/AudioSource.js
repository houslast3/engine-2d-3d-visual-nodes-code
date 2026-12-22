// file: engine/audio/AudioSource.js
// Fonte de áudio com handle de reprodução.

export class AudioSource {
  constructor(id, clip = null) {
    this.id = id;
    this.clip = clip;
    this.playing = true;
    this.volume = 1;
    this.pitch = 1;
    this.loop = false;
    this.position = { x: 0, y: 0, z: 0 };
  }
}

export default AudioSource;
