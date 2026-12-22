// file: engine/core/Time.js
// Gerenciamento determinístico de tempo, delta, FPS e escalonamento.

/**
 * Relógio central da engine.
 */
export class Time {
  constructor() {
    this.elapsed = 0;
    this.delta = 0.01667;
    this.rawDelta = 0.01667;
    this.fixedDelta = 1 / 60;
    this.maxDelta = 0.1; // 100 ms em segundos
    this.timeScale = 1;
    this.frame = 0;
    this.fps = 60;
    this.alpha = 0;
    this._fpsSamples = new Float32Array(30);
    this._fpsIndex = 0;
    this._fpsCount = 0;
    this._lastTimestamp = 0;
    this._initialized = false;
  }

  /**
   * Define o timestep fixo em Hz.
   * @param {number} hz
   */
  setFixedStep(hz) {
    if (hz <= 0) throw new Error('Frequência do fixed step deve ser positiva.');
    this.fixedDelta = 1 / hz;
  }

  /**
   * Define o clamp máximo de delta em milissegundos.
   * @param {number} ms
   */
  setMaxDelta(ms) {
    if (ms <= 0) throw new Error('maxDelta deve ser positivo.');
    this.maxDelta = ms / 1000;
  }

  /**
   * Atualiza o relógio com o timestamp atual em ms.
   * @param {number} nowMs
   * @returns {number} Delta clampado em segundos.
   */
  tick(nowMs) {
    if (!this._initialized) {
      this._initialized = true;
      this._lastTimestamp = nowMs;
      return 0;
    }
    const raw = (nowMs - this._lastTimestamp) / 1000;
    this._lastTimestamp = nowMs;
    this.rawDelta = Math.max(0, raw);
    const clamped = Math.min(this.rawDelta, this.maxDelta) * this.timeScale;
    this.delta = clamped;
    this.elapsed += clamped;
    this.frame++;

    if (raw > 0) {
      const instantFps = 1 / raw;
      this._fpsSamples[this._fpsIndex] = Math.min(240, instantFps);
      this._fpsIndex = (this._fpsIndex + 1) % this._fpsSamples.length;
      if (this._fpsCount < this._fpsSamples.length) this._fpsCount++;
      let sum = 0;
      for (let i = 0; i < this._fpsCount; i++) sum += this._fpsSamples[i];
      this.fps = Math.round(sum / this._fpsCount);
    }
    return clamped;
  }

  /**
   * Reseta contadores de tempo.
   */
  reset() {
    this.elapsed = 0;
    this.delta = this.fixedDelta;
    this.rawDelta = this.fixedDelta;
    this.frame = 0;
    this.alpha = 0;
    this._lastTimestamp = 0;
    this._initialized = false;
    this._fpsIndex = 0;
    this._fpsCount = 0;
  }

  /**
   * Retorna timestamp de alta precisão (ms).
   * @returns {number}
   */
  static now() {
    return typeof performance !== 'undefined' ? performance.now() : Date.now();
  }
}

export default Time;
