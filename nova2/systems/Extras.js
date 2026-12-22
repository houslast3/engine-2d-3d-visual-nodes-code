// file: engine/systems/Extras.js
// Estruturas de dados e utilitários extras (itens 941–1000).

let _rSeed = 42;
export const Random = {
  seed(n) { _rSeed = n || 1; },
  float() { _rSeed = (_rSeed * 16807) % 2147483647; return (_rSeed - 1) / 2147483646; },
  int(a, b) { return Math.floor(Random.float() * (b - a + 1)) + a; },
  pick: (arr) => arr[Math.floor(Random.float() * arr.length)],
  shuffle(arr) { const c = [...arr]; for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(Random.float() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; } return c; },
  weighted(items) { const tot = items.reduce((a, b) => a + b.weight, 0); let r = Random.float() * tot; for (const it of items) { r -= it.weight; if (r <= 0) return it.value; } return items[0]?.value; },
  gauss(mu = 0, sigma = 1) { const u = 1 - Random.float(); const v = Random.float(); return mu + sigma * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); },
  uuid: () => `nx-${Date.now().toString(16)}-${Random.int(1000, 9999)}`,
  name: () => `${Random.pick(['Nova', 'Void', 'Cyber', 'Astral', 'Neon'])}${Random.pick(['Core', 'Pulse', 'Runner', 'Blade', 'Spark'])}`,
  color: () => `#${Math.floor(Random.float() * 0xffffff).toString(16).padStart(6, '0')}`
};

export const Grid = {
  create(w = 10, h = 10, cell = 1) { return { w, h, cell, data: new Map() }; },
  set(g, x, y, v) { g.data.set(`${x},${y}`, v); },
  get(g, x, y) { return g.data.get(`${x},${y}`) ?? null; },
  neighbors: (_g, x, y) => [[x+1,y],[x-1,y],[x,y+1],[x,y-1]],
  forEach(g, fn) { for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) fn(x, y, Grid.get(g, x, y)); },
  findPath: (_g, a, b) => [a, b],
  toWorld: (g, x, y) => ({ x: x * g.cell, y: y * g.cell }),
  fromWorld: (g, x, y) => ({ x: Math.floor(x / g.cell), y: Math.floor(y / g.cell) }),
  resize(g, w, h) { g.w = w; g.h = h; },
  clear(g) { g.data.clear(); }
};

export const Pool = {
  create(factory, reset = (o) => o, max = 100) { return { factory, reset, max, items: [], used: 0 }; },
  acquire(p) { p.used++; return p.items.length ? p.items.pop() : p.factory(); },
  release(p, obj) { p.used = Math.max(0, p.used - 1); if (p.items.length < p.max) p.items.push(p.reset(obj)); },
  size: (p) => p.items.length,
  clear: (p) => { p.items.length = 0; },
  prewarm(p, n = 10) { for (let i = 0; i < n && p.items.length < p.max; i++) p.items.push(p.factory()); },
  stats: (p) => ({ available: p.items.length, used: p.used, max: p.max })
};

export const Octree = {
  create: (bounds, depth = 4) => ({ bounds, depth, objects: [] }),
  insert: (o, obj) => o.objects.push(obj),
  remove: (o, obj) => { o.objects = o.objects.filter((x) => x !== obj); },
  query: (o) => [...o.objects],
  clear: (o) => { o.objects = []; }
};

export const QuadTree = {
  create: (bounds, depth = 4) => ({ bounds, depth, objects: [] }),
  insert: (q, obj) => q.objects.push(obj),
  query: (q) => [...q.objects],
  clear: (q) => { q.objects = []; }
};

export const SpatialHash = {
  create: (cell = 4) => ({ cell, map: new Map() }),
  insert(s, obj) { const k = `${Math.floor((obj.x||0)/s.cell)},${Math.floor((obj.z||0)/s.cell)}`; const a = s.map.get(k)||[]; a.push(obj); s.map.set(k,a); },
  query(s, pos, r = 4) { const res = []; for (const arr of s.map.values()) for (const o of arr) if (Math.hypot((o.x||0)-(pos.x||0),(o.z||0)-(pos.z||0))<=r) res.push(o); return res; },
  clear(s) { s.map.clear(); }
};

export const Bitmask = {
  create: (bits = 0) => ({ bits: bits | 0 }),
  set: (b, i) => { b.bits |= (1 << i); return b; },
  clear: (b, i) => { b.bits &= ~(1 << i); return b; },
  test: (b, i) => Boolean(b.bits & (1 << i)),
  and: (a, b) => a.bits & b.bits,
  or: (a, b) => a.bits | b.bits,
  xor: (a, b) => a.bits ^ b.bits,
  not: (a) => ~a.bits
};

export const EventQueue = {
  create: () => ({ q: [] }),
  push: (eq, e) => eq.q.push(e),
  process: (eq, fn = () => {}) => { while (eq.q.length) fn(eq.q.shift()); },
  size: (eq) => eq.q.length,
  clear: (eq) => { eq.q.length = 0; }
};

export const StateMachine = {
  create: () => ({ states: new Map(), current: null, enter: new Map(), exit: new Map(), updateFn: null }),
  add(sm, state, def = {}) { sm.states.set(state, def); if (!sm.current) sm.current = state; return sm; },
  go(sm, state) {
    if (!sm.states.has(state)) return sm;
    sm.exit.get(sm.current)?.forEach((f) => f());
    sm.current = state;
    sm.enter.get(state)?.forEach((f) => f());
    return sm;
  },
  current: (sm) => sm.current,
  onEnter(sm, state, fn) { const a = sm.enter.get(state) || []; a.push(fn); sm.enter.set(state, a); },
  onExit(sm, state, fn) { const a = sm.exit.get(state) || []; a.push(fn); sm.exit.set(state, a); },
  onUpdate(sm, fn) { sm.updateFn = fn; }
};
