// file: engine/core/Logger.js
// Sistema de logs estruturado com níveis, histórico e emissão de eventos.

const LEVELS = { debug: 0, info: 1, warn: 2, error: 3, silent: 4 };

/**
 * Logger central da engine com buffer circular e integração com o painel Console.
 */
export class Logger {
  /**
   * @param {import('./EventBus.js').EventBus|null} [eventBus]
   */
  constructor(eventBus = null) {
    this.eventBus = eventBus;
    this.level = LEVELS.info;
    this.levelName = 'info';
    /** @type {Array<{id:number, level:string, time:string, message:string, args:Array<*>, stack:string}>} */
    this.entries = [];
    this.maxEntries = 1000;
    this._nextId = 1;
  }

  /**
   * Define o nível mínimo de log.
   * @param {'debug'|'info'|'warn'|'error'|'silent'} level
   */
  setLevel(level) {
    const key = String(level).toLowerCase();
    if (!(key in LEVELS)) {
      throw new Error(`Nível de log inválido: ${level}`);
    }
    this.level = LEVELS[key];
    this.levelName = key;
  }

  /**
   * Registra uma entrada de log.
   * @param {'debug'|'info'|'warn'|'error'} level
   * @param {Array<*>} args
   */
  _write(level, args) {
    if (LEVELS[level] < this.level) return;
    const now = new Date();
    const time = now.toTimeString().slice(0, 8);
    const message = args.map((a) => {
      if (a instanceof Error) return a.message;
      if (typeof a === 'object' && a !== null) {
        try { return JSON.stringify(a); } catch { return String(a); }
      }
      return String(a);
    }).join(' ');
    const stack = args.find((a) => a instanceof Error)?.stack || '';
    const entry = { id: this._nextId++, level, time, message, args, stack };
    this.entries.push(entry);
    if (this.entries.length > this.maxEntries) {
      this.entries.shift();
    }
    this.eventBus?.emit('log', entry);
    if (typeof console !== 'undefined') {
      const fn = level === 'error' ? console.error : level === 'warn' ? console.warn : level === 'debug' ? console.debug : console.log;
      fn(`[Nexus ${level.toUpperCase()}]`, ...args);
    }
  }

  debug(...args) { this._write('debug', args); }
  info(...args) { this._write('info', args); }
  warn(...args) { this._write('warn', args); }
  error(...args) { this._write('error', args); }

  /**
   * Limpa o histórico de logs.
   */
  clear() {
    this.entries.length = 0;
    this.eventBus?.emit('log:clear');
  }

  /**
   * Filtra entradas por nível ou busca textual.
   * @param {{level?:string, search?:string}} [filter]
   */
  getEntries(filter = {}) {
    return this.entries.filter((e) => {
      if (filter.level && filter.level !== 'all' && e.level !== filter.level) return false;
      if (filter.search && !e.message.toLowerCase().includes(filter.search.toLowerCase())) return false;
      return true;
    });
  }
}

export default Logger;
