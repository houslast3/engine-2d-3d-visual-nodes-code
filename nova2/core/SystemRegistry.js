// file: engine/core/SystemRegistry.js
// Registro extensível de sistemas da engine.

/**
 * Registro central de subsistemas (render, physics, audio, ai, etc.).
 */
export class SystemRegistry {
  constructor() {
    /** @type {Map<string, any>} */
    this._systems = new Map();
    /** @type {Array<{name:string, system:any, priority:number}>} */
    this._ordered = [];
  }

  /**
   * Registra um sistema por nome e prioridade.
   * @param {string} name
   * @param {any} system
   * @param {number} [priority=0]
   * @returns {any}
   */
  register(name, system, priority = 0) {
    if (!name || typeof name !== 'string') {
      throw new Error('Nome do sistema inválido.');
    }
    this._systems.set(name, system);
    const idx = this._ordered.findIndex((s) => s.name === name);
    if (idx >= 0) this._ordered.splice(idx, 1);
    this._ordered.push({ name, system, priority });
    this._ordered.sort((a, b) => a.priority - b.priority);
    return system;
  }

  /**
   * Obtém um sistema registrado pelo nome.
   * @param {string} name
   * @returns {any}
   */
  get(name) {
    return this._systems.get(name) || null;
  }

  /**
   * Verifica se um sistema está registrado.
   * @param {string} name
   * @returns {boolean}
   */
  has(name) {
    return this._systems.has(name);
  }

  /**
   * Remove um sistema registrado.
   * @param {string} name
   * @returns {boolean}
   */
  unregister(name) {
    const idx = this._ordered.findIndex((s) => s.name === name);
    if (idx >= 0) this._ordered.splice(idx, 1);
    return this._systems.delete(name);
  }

  /**
   * Lista nomes de todos os sistemas registrados.
   * @returns {Array<string>}
   */
  list() {
    return this._ordered.map((s) => s.name);
  }

  /**
   * Itera sobre sistemas em ordem de prioridade.
   * @param {(system:any, name:string)=>void} fn
   */
  forEach(fn) {
    for (const item of this._ordered) {
      fn(item.system, item.name);
    }
  }

  /**
   * Libera recursos de todos os sistemas que possuem dispose().
   */
  disposeAll() {
    for (const item of this._ordered) {
      if (typeof item.system?.dispose === 'function') {
        try { item.system.dispose(); } catch (err) { console.error(`[System:${item.name}]`, err); }
      }
    }
    this._systems.clear();
    this._ordered.length = 0;
  }
}

export default SystemRegistry;
