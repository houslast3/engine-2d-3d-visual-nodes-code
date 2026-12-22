// file: engine/audio/AudioEffect.js
// Efeitos procedurais de áudio (filtros, compressor, delay).

export class AudioEffect {
  constructor(type = 'lowpass', params = {}) {
    this.type = type;
    this.params = params;
  }
}

export default AudioEffect;
