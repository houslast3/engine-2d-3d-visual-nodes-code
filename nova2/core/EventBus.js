// file: engine/core/EventBus.js
// Barramento de eventos central para comunicação reativa entre sistemas.

/**
 * Barramento de eventos publish/subscribe leve e rápido.
 */
export class EventBus {
  constructor() {
    /** @type {Map<string, Set<Function>>} */
    this._listeners = new Map();
    /** @type {Map<string, Set<Function>>} */
    this._onceListeners = new Map();
  }

  /**
   * Assina um evento.
   * @param {string} event
   * @param {Function} fn
   * @returns {Function} Função de cancelamento.
   */
  on(event, fn) {
    if (typeof fn !== 'function') throw new TypeError('Listener deve ser uma função.');
    let set = this._listeners.get(event);
    if (!set) {
      set = new Set();
      this._listeners.set(event, set);
    }
    set.add(fn);
    return () => this.off(event, fn);
  }

  /**
   * Assina um evento para disparo único.
   * @param {string} event
   * @param {Function} fn
   * @returns {Function}
   */
  once(event, fn) {
    if (typeof fn !== 'function') throw new TypeError('Listener deve ser uma função.');
    let set = this._onceListeners.get(event);
    if (!set) {
      set = new Set();
      this._onceListeners.set(event, set);
    }
    set.add(fn);
    return () => set.delete(fn);
  }

  /**
   * Remove assinatura de um evento.
   * @param {string} event
   * @param {Function} [fn]
   */
  off(event, fn) {
    if (!fn) {
      this._listeners.delete(event);
      this._onceListeners.delete(event);
      return;
    }
    this._listeners.get(event)?.delete(fn);
    this._onceListeners.get(event)?.delete(fn);
  }

  /**
   * Dispara um evento com dados opcionais.
   * @param {string} event
   * @param {*} [data]
   */
  emit(event, data) {
    const set = this._listeners.get(event);
    if (set) {
      for (const fn of set) {
        try { fn(data); } catch (err) { console.error(`[EventBus:${event}]`, err); }
      }
    }
    const onceSet = this._onceListeners.get(event);
    if (onceSet) {
      this._onceListeners.delete(event);
      for (const fn of onceSet) {
        try { fn(data); } catch (err) { console.error(`[EventBus:${event}:once]`, err); }
      }
    }
  }

  /**
   * Limpa todos os listeners.
   */
  clear() {
    this._listeners.clear();
    this._onceListeners.clear();
  }

  /**
   * Retorna quantidade de listeners para um evento ou total.
   * @param {string} [event]
   * @returns {number}
   */
  listenerCount(event) {
    if (event) {
      return (this._listeners.get(event)?.size || 0) + (this._onceListeners.get(event)?.size || 0);
    }
    let total = 0;
    for (const s of this._listeners.values()) total += s.size;
    for (const s of this._onceListeners.values()) total += s.size;
    return total;
  }
}

export default EventBus;
