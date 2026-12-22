// file: engine/systems/UIAPI.js
// Helpers programáticos de UI in-engine (itens 551–600).

function makeEl(tag, className, text = '') {
  if (typeof document === 'undefined') return { tag, className, text, children: [], appendChild() {} };
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  return el;
}

export const UI = {
  createRoot: () => makeEl('div', 'nx-ui-root'),
  panel: (params = {}) => makeEl('div', 'nx-panel', params.title || ''),
  button: (text, onClick) => { const b = makeEl('button', 'nx-btn', text); if (onClick && b.addEventListener) b.addEventListener('click', onClick); return b; },
  label: (text) => makeEl('span', 'nx-label', text),
  input: (placeholder, onChange) => { const i = makeEl('input', 'nx-input'); if (i.placeholder !== undefined) i.placeholder = placeholder; if (onChange && i.addEventListener) i.addEventListener('input', (e) => onChange(e.target.value)); return i; },
  slider: (min, max, onChange) => { const i = makeEl('input', 'nx-slider'); if (i.type !== undefined) { i.type = 'range'; i.min = min; i.max = max; } if (onChange && i.addEventListener) i.addEventListener('input', (e) => onChange(Number(e.target.value))); return i; },
  toggle: (initial, onChange) => { const i = makeEl('input', 'nx-toggle'); if (i.type !== undefined) { i.type = 'checkbox'; i.checked = Boolean(initial); } if (onChange && i.addEventListener) i.addEventListener('change', (e) => onChange(e.target.checked)); return i; },
  dropdown: (items = [], onChange) => { const s = makeEl('select', 'nx-select'); if (s.appendChild) items.forEach((it) => { const o = makeEl('option', '', String(it)); s.appendChild(o); }); if (onChange && s.addEventListener) s.addEventListener('change', (e) => onChange(e.target.value)); return s; },
  image: (src) => { const img = makeEl('img', 'nx-img'); if (img.src !== undefined) img.src = src; return img; },
  progress: (value = 0) => { const p = makeEl('progress', 'nx-progress'); if (p.max !== undefined) { p.max = 100; p.value = value * 100; } return p; },
  list: (items = []) => ({ type: 'list', items }),
  tabs: (tabs = []) => ({ type: 'tabs', tabs }),
  grid: (cols = 2) => ({ type: 'grid', cols }),
  flex: (direction = 'row') => ({ type: 'flex', direction }),
  stack: () => ({ type: 'stack' }),
  modal: (title, content) => ({ type: 'modal', title, content }),
  toast: (message, type = 'info') => {
    if (typeof document === 'undefined') return { message, type };
    const t = makeEl('div', `nx-toast nx-toast-${type}`, message);
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 2600);
    return t;
  },
  tooltip: (text) => ({ type: 'tooltip', text }),
  menu: (items = []) => ({ type: 'menu', items }),
  contextMenu: (items = []) => ({ type: 'contextMenu', items }),
  colorPicker: (value = '#4f8cff') => ({ type: 'colorPicker', value }),
  numberDrag: (value = 0, min = -999, max = 999) => ({ type: 'numberDrag', value, min, max }),
  vector3: (value = [0, 0, 0]) => ({ type: 'vector3', value }),
  assetSlot: (type = 'any') => ({ type: 'assetSlot', assetType: type }),
  search: (query = '') => ({ type: 'search', query }),
  hierarchy: (tree = []) => ({ type: 'hierarchy', tree }),
  inspector: (node = null) => ({ type: 'inspector', node }),
  timeline: (tracks = []) => ({ type: 'timeline', tracks }),
  graphEditor: (graph = null) => ({ type: 'graphEditor', graph }),
  codeEditor: (code = '') => ({ type: 'codeEditor', code }),
  canvas: (width = 800, height = 450) => { const c = makeEl('canvas'); if (c.width !== undefined) { c.width = width; c.height = height; } return c; },
  split: (a, b, ratio = 0.5) => ({ type: 'split', a, b, ratio }),
  dock: (panels = []) => ({ type: 'dock', panels }),
  statusBar: (items = []) => ({ type: 'statusBar', items }),
  menuBar: (menus = []) => ({ type: 'menuBar', menus }),
  toolbar: (buttons = []) => ({ type: 'toolbar', buttons }),
  console: (lines = []) => ({ type: 'console', lines }),
  loading: (progress = 0) => ({ type: 'loading', progress }),
  errorOverlay: (message = '') => ({ type: 'errorOverlay', message }),
  confirm: (title) => typeof window !== 'undefined' ? window.confirm(title) : true,
  prompt: (title) => typeof window !== 'undefined' ? window.prompt(title) : '',
  alert: (title, message) => typeof window !== 'undefined' ? window.alert(`${title}\n${message || ''}`) : undefined,
  theme: {
    dark: () => typeof document !== 'undefined' && document.documentElement.setAttribute('data-theme', 'dark'),
    light: () => typeof document !== 'undefined' && document.documentElement.setAttribute('data-theme', 'light'),
    custom: (tokens = {}) => { if (typeof document !== 'undefined') for (const [k, v] of Object.entries(tokens)) document.documentElement.style.setProperty(k, v); }
  },
  scale: (factor = 1) => { if (typeof document !== 'undefined') document.documentElement.style.fontSize = `${13 * factor}px`; },
  focus: (w) => w?.focus?.(),
  blur: () => typeof document !== 'undefined' && document.activeElement?.blur?.(),
  undo: () => true,
  redo: () => true
};

export default UI;
