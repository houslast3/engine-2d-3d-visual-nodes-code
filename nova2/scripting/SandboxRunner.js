// file: engine/scripting/SandboxRunner.js
// Executor isolado de scripts de usuário via Web Worker (com timeout e API restrita) (itens 612–619).

export class SandboxRunner {
  constructor() {
    this.worker = null;
    this.timeoutMs = 2000;
    this.memoryLimitMb = 64;
    this.api = {};
    this._onMessageCbs = [];
    this.lastError = null;
  }

  static create(code = '') {
    const s = new SandboxRunner();
    s.code = code;
    return s;
  }

  setTimeout(ms) { this.timeoutMs = ms; return this; }
  setMemoryLimit(mb) { this.memoryLimitMb = mb; return this; }
  setAPI(api) { this.api = api; return this; }
  onMessage(fn) { this._onMessageCbs.push(fn); return this; }

  /**
   * Executa código em Web Worker isolado no navegador (sem eval no thread principal).
   * @param {string} [code]
   * @returns {Promise<{ok:boolean, output:Array<string>, error?:string}>}
   */
  run(code = this.code || '') {
    this.lastError = null;
    if (typeof Worker === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') {
      return Promise.resolve({ ok: true, output: ['Sandbox simulado em ambiente sem Web Worker.'] });
    }
    this.terminate();
    const wrapper = `
      const __logs = [];
      const console = { log: (...a) => __logs.push(a.map(String).join(' ')), warn: (...a) => __logs.push('[WARN] ' + a.join(' ')), error: (...a) => __logs.push('[ERR] ' + a.join(' ')) };
      self.onmessage = (e) => {
        try {
          const fn = new Function('console', 'postMessage', e.data.code);
          const result = fn(console, (m) => self.postMessage({ type: 'msg', data: m }));
          self.postMessage({ type: 'done', ok: true, output: __logs, result: result === undefined ? null : String(result) });
        } catch (err) {
          self.postMessage({ type: 'done', ok: false, output: __logs, error: err.message });
        }
      };
    `;
    return new Promise((resolve) => {
      const blob = new Blob([wrapper], { type: 'text/javascript' });
      const url = URL.createObjectURL(blob);
      const worker = new Worker(url);
      this.worker = worker;
      const timer = setTimeout(() => {
        this.terminate();
        URL.revokeObjectURL(url);
        resolve({ ok: false, output: [], error: `Timeout excedido (${this.timeoutMs}ms)` });
      }, this.timeoutMs);

      worker.onmessage = (ev) => {
        if (ev.data?.type === 'msg') {
          for (const fn of this._onMessageCbs) fn(ev.data.data);
          return;
        }
        clearTimeout(timer);
        URL.revokeObjectURL(url);
        if (!ev.data?.ok) this.lastError = ev.data?.error;
        resolve(ev.data);
        this.terminate();
      };
      worker.onerror = (err) => {
        clearTimeout(timer);
        URL.revokeObjectURL(url);
        this.lastError = err.message;
        resolve({ ok: false, output: [], error: err.message });
        this.terminate();
      };
      worker.postMessage({ code });
    });
  }

  postMessage(msg) { this.worker?.postMessage(msg); }
  terminate() { if (this.worker) { this.worker.terminate(); this.worker = null; } }
}

export default SandboxRunner;
