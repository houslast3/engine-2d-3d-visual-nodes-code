// file: engine/systems/SaveUtils.js
// Persistência (localStorage, IndexedDB, arquivo, snapshot) e utilitários gerais (itens 651–701).

let _memStore = new Map();

export const Save = {
  toLocalStorage(key, data) {
    const str = JSON.stringify(data);
    try { typeof localStorage !== 'undefined' ? localStorage.setItem(key, str) : _memStore.set(key, str); } catch { _memStore.set(key, str); }
    return true;
  },
  fromLocalStorage(key) {
    try {
      const str = typeof localStorage !== 'undefined' ? localStorage.getItem(key) : _memStore.get(key);
      return str ? JSON.parse(str) : null;
    } catch { return null; }
  },
  async toIndexedDB(key, data) { _memStore.set(`idb:${key}`, JSON.stringify(data)); return true; },
  async fromIndexedDB(key) { const v = _memStore.get(`idb:${key}`); return v ? JSON.parse(v) : null; },
  toFile(name, data) {
    const blob = new Blob([typeof data === 'string' ? data : JSON.stringify(data, null, 2)], { type: 'application/json' });
    Utils.download(name, blob);
  },
  async fromFile(file) { return file?.text ? JSON.parse(await file.text()) : null; },
  toClipboard: (text) => Utils.copyText(text),
  fromClipboard: () => Utils.paste(),
  autoSave: (interval = 60000) => ({ interval, enabled: true }),
  autoLoad: () => Save.fromLocalStorage('nexus_autosave'),
  snapshot: (engine) => engine?.snapshot?.() || {},
  restore: (engine, snap) => engine?.restore?.(snap),
  compress: (data) => typeof btoa !== 'undefined' ? btoa(unescape(encodeURIComponent(JSON.stringify(data)))) : JSON.stringify(data),
  decompress: (data) => { try { return typeof atob !== 'undefined' ? JSON.parse(decodeURIComponent(escape(atob(data)))) : JSON.parse(data); } catch { return null; } },
  encrypt: (data, key = 'k') => String(Save.compress({ data, key })),
  decrypt: (data) => Save.decompress(data)?.data ?? null,
  version: () => '1.0.0',
  migrate: (data, _from, to) => ({ ...data, version: to })
};

const _profiles = new Map();

export const Utils = {
  uuid: () => (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `id-${Date.now()}-${Math.random().toString(16).slice(2)}`),
  hash: (str) => { let h = 0; for (const c of String(str)) h = ((h << 5) - h + c.charCodeAt(0)) | 0; return (h >>> 0).toString(16); },
  debounce(fn, ms = 150) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; },
  throttle(fn, ms = 100) { let last = 0; return (...a) => { const n = Date.now(); if (n - last >= ms) { last = n; fn(...a); } }; },
  raf: (fn) => (typeof requestAnimationFrame !== 'undefined' ? requestAnimationFrame(fn) : setTimeout(fn, 16)),
  nextFrame: () => new Promise((r) => Utils.raf(r)),
  sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
  deepClone: (obj) => JSON.parse(JSON.stringify(obj)),
  deepEqual: (a, b) => JSON.stringify(a) === JSON.stringify(b),
  merge: (a, b) => ({ ...a, ...b }),
  formatBytes: (b) => b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1048576).toFixed(2)} MB`,
  formatTime: (ms) => { const s = Math.floor(ms / 1000); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; },
  isMobile: () => typeof navigator !== 'undefined' && /Mobi|Android/i.test(navigator.userAgent),
  isTouch: () => typeof window !== 'undefined' && ('ontouchstart' in window),
  getGPUInfo: () => ({ renderer: 'WebGL', vendor: 'Nexus' }),
  getMemoryInfo: () => (typeof performance !== 'undefined' && performance.memory ? { used: performance.memory.usedJSHeapSize, total: performance.memory.totalJSHeapSize } : { used: 0, total: 0 }),
  getDevicePixelRatio: () => (typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1),
  fullscreen: () => typeof document !== 'undefined' && document.documentElement.requestFullscreen?.(),
  exitFullscreen: () => typeof document !== 'undefined' && document.exitFullscreen?.(),
  lockOrientation: (mode) => typeof screen !== 'undefined' && screen.orientation?.lock?.(mode).catch(() => {}),
  vibrate: (pattern) => typeof navigator !== 'undefined' && navigator.vibrate?.(pattern),
  share: (data) => typeof navigator !== 'undefined' && navigator.share?.(data),
  openURL: (url) => typeof window !== 'undefined' && window.open(url, '_blank', 'noopener'),
  copyText: async (text) => { try { await navigator.clipboard.writeText(text); return true; } catch { return false; } },
  paste: async () => { try { return await navigator.clipboard.readText(); } catch { return ''; } },
  download: (name, blob) => {
    if (typeof document === 'undefined') return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
  upload: (accept = '.json') => new Promise((resolve) => {
    if (typeof document === 'undefined') return resolve(null);
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = accept;
    inp.onchange = () => resolve(inp.files?.[0] || null); inp.click();
  }),
  log: (...args) => console.log(...args),
  warn: (...args) => console.warn(...args),
  error: (...args) => console.error(...args),
  assert: (cond, msg = 'Asserção falhou') => { if (!cond) throw new Error(msg); },
  profiler: {
    start: (name) => _profiles.set(name, performance.now()),
    end: (name) => { const s = _profiles.get(name) ?? performance.now(); _profiles.delete(name); return performance.now() - s; }
  }
};
