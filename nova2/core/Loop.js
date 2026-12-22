// file: engine/core/Loop.js
// Loop principal com fixed timestep (60 Hz) e interpolação (alpha).

import { Time } from './Time.js';

/**
 * Controla o ciclo de atualização determinístico e renderização.
 */
export class Loop {
  /**
   * @param {{time: Time, onFixedUpdate: Function, onUpdate?: Function, onRender: Function}} opts
   */
  constructor({ time, onFixedUpdate, onUpdate, onRender }) {
    this.time = time || new Time();
    this.onFixedUpdate = onFixedUpdate;
    this.onUpdate = onUpdate || (() => {});
    this.onRender = onRender;
    this.running = false;
    this.paused = false;
    this._accumulator = 0;
    this._rafId = 0;
    this._boundFrame = this._frame.bind(this);
  }

  /**
   * Inicia o loop principal.
   */
  start() {
    if (this.running) return;
    this.running = true;
    this.paused = false;
    this.time._lastTimestamp = Time.now();
    this._rafId = this._requestFrame(this._boundFrame);
  }

  /**
   * Para completamente o loop.
   */
  stop() {
    this.running = false;
    if (this._rafId && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(this._rafId);
    }
    this._rafId = 0;
    this._accumulator = 0;
  }

  /**
   * Pausa a lógica sem interromper o render do editor.
   */
  pause() {
    this.paused = true;
  }

  /**
   * Retoma a execução da lógica.
   */
  resume() {
    this.paused = false;
    this.time._lastTimestamp = Time.now();
  }

  /**
   * Executa um frame manual (útil para testes determinísticos).
   * @param {number} nowMs
   */
  step(nowMs) {
    const dt = this.time.tick(nowMs);
    if (!this.paused) {
      this._accumulator += dt;
      const fixedDt = this.time.fixedDelta;
      let steps = 0;
      while (this._accumulator >= fixedDt && steps < 8) {
        this.onFixedUpdate(fixedDt);
        this._accumulator -= fixedDt;
        steps++;
      }
      this.onUpdate(dt);
    }
    const alpha = this._accumulator / this.time.fixedDelta;
    this.time.alpha = alpha;
    this.onRender(alpha);
  }

  _frame(nowMs) {
    if (!this.running) return;
    try {
      this.step(nowMs);
    } catch (err) {
      if (typeof this.onError === 'function') this.onError(err);
      else if (typeof console !== 'undefined') console.error('[Loop Error]', err);
    }
    this._rafId = this._requestFrame(this._boundFrame);
  }

  _requestFrame(cb) {
    if (typeof requestAnimationFrame !== 'undefined') {
      return requestAnimationFrame(cb);
    }
    return setTimeout(() => cb(Time.now()), 16);
  }
}

export default Loop;
