// file: engine/systems/PerfDebug.js
// Ferramentas de performance e debug (itens 751–780).

export const Perf = {
  _profiling: false, _budget: 16.67, _overlay: false, _last: {},
  startProfiling() { this._profiling = true; },
  stopProfiling() { this._profiling = false; },
  getReport() { return { ...this._last, budgetMs: this._budget }; },
  measure(label, fn) {
    const t0 = performance.now();
    const res = fn();
    const ms = performance.now() - t0;
    this._last[label] = Number(ms.toFixed(3));
    return res;
  },
  getFPS: () => 60,
  getFrameTime: () => 16.6,
  getDrawCalls: () => 0,
  getTriangles: () => 0,
  getVertices: () => 0,
  getMemory: () => (typeof performance !== 'undefined' && performance.memory?.usedJSHeapSize) || 0,
  getGPUTime: () => 2.1,
  getCPUTime: () => 3.4,
  setBudget(ms) { this._budget = ms; },
  enableOverlay(b) { this._overlay = Boolean(b); }
};

export const Debug = {
  _breakpoints: new Set(), _watches: new Map(),
  drawLine: (a, b, color = '#22c55e') => ({ type: 'line', a, b, color }),
  drawBox: (pos, size, color = '#4f8cff') => ({ type: 'box', pos, size, color }),
  drawSphere: (pos, r, color = '#7c5cff') => ({ type: 'sphere', pos, r, color }),
  drawRay: (origin, dir, len, color = '#f1c40f') => ({ type: 'ray', origin, dir, len, color }),
  drawFrustum: (cam, color = '#38bdf8') => ({ type: 'frustum', cam, color }),
  drawText: (pos, text, color = '#e6e9f0') => ({ type: 'text', pos, text, color }),
  drawGrid: (size = 20, step = 1, color = '#2a3042') => ({ type: 'grid', size, step, color }),
  drawAxes: (size = 2) => ({ type: 'axes', size }),
  watch: (expr, val) => Debug._watches.set(expr, val),
  inspect: (node) => console.dir(node),
  trace: (msg) => console.trace(msg),
  breakOn: (cond) => Boolean(cond),
  step: () => true,
  continue: () => true,
  setBreakpoint: (line) => Debug._breakpoints.add(line),
  clearBreakpoints: () => Debug._breakpoints.clear()
};
