// file: engine/systems/TestFramework.js
// Mini framework de testes unitários integrado à engine (itens 921–940).

let _suites = [];
let _results = [];
let _seed = 1;
let _fakeMs = 0;

export const Test = {
  describe(name, fn) { _suites.push({ name, fn }); },
  it(name, fn) {
    try { fn(); _results.push({ name, pass: true }); }
    catch (err) { _results.push({ name, pass: false, error: err.message }); }
  },
  expect(v) {
    return {
      toBe: (e) => Test.assertEqual(v, e),
      toBeCloseTo: (e, eps = 1e-3) => Test.assertClose(v, e, eps),
      toBeTruthy: () => { if (!v) throw new Error(`Esperado truthy, recebeu ${v}`); }
    };
  },
  assertEqual(a, b) { if (a !== b) throw new Error(`Esperado ${b}, recebeu ${a}`); },
  assertClose(a, b, eps = 1e-3) { if (Math.abs(a - b) > eps) throw new Error(`Esperado ~${b}, recebeu ${a}`); },
  assertThrows(fn) { let ok = false; try { fn(); } catch { ok = true; } if (!ok) throw new Error('Esperado exceção.'); },
  mock: (fn = () => {}) => (...a) => fn(...a),
  spy: (obj, method) => { const orig = obj[method]; const calls = []; obj[method] = (...a) => { calls.push(a); return orig.apply(obj, a); }; return calls; },
  snapshot: (obj) => JSON.stringify(obj),
  cover: (fn) => fn(),
  run(suite = null) {
    _results = [];
    const list = suite ? [suite] : _suites;
    for (const s of list) s.fn?.();
    return Test.report();
  },
  report: () => ({ total: _results.length, passed: _results.filter((r) => r.pass).length, failed: _results.filter((r) => !r.pass).length, results: [..._results] }),
  watch: () => true,
  bench(fn, iters = 1000) { const t0 = performance.now(); for (let i = 0; i < iters; i++) fn(i); return performance.now() - t0; },
  seed: (n) => { _seed = n; },
  random: () => { _seed = (_seed * 16807) % 2147483647; return (_seed - 1) / 2147483646; },
  fakeTime: () => { _fakeMs = 0; },
  advanceTime: (ms) => { _fakeMs += ms; return _fakeMs; },
  reset: () => { _suites = []; _results = []; _fakeMs = 0; },
  ci: () => Test.report().failed === 0
};

export default Test;
