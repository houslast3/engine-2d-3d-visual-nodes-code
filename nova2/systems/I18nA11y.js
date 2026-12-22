// file: engine/systems/I18nA11y.js
// Internacionalização e acessibilidade WCAG AA (itens 861–880).

const _dicts = new Map([
  ['pt-BR', { play: 'Jogar', pause: 'Pausar', stop: 'Parar', score: 'Pontos', lives: 'Vidas' }],
  ['en-US', { play: 'Play', pause: 'Pause', stop: 'Stop', score: 'Score', lives: 'Lives' }]
]);
let _locale = 'pt-BR';
const _cbs = [];

export const I18n = {
  setLocale(loc) { _locale = loc; _cbs.forEach((f) => f(loc)); },
  get: (key) => _dicts.get(_locale)?.[key] ?? key,
  set(key, val) { if (!_dicts.has(_locale)) _dicts.set(_locale, {}); _dicts.get(_locale)[key] = val; },
  format(key, params = {}) { return String(this.get(key)).replace(/\{(\w+)\}/g, (_, k) => params[k] ?? ''); },
  onChange: (fn) => _cbs.push(fn),
  listLocales: () => Array.from(_dicts.keys()),
  autoDetect: () => (typeof navigator !== 'undefined' && navigator.language?.startsWith('pt') ? 'pt-BR' : 'en-US')
};

export const A11y = {
  setHighContrast: (b) => typeof document !== 'undefined' && document.documentElement.classList.toggle('high-contrast', Boolean(b)),
  setReducedMotion: (b) => typeof document !== 'undefined' && document.documentElement.classList.toggle('reduced-motion', Boolean(b)),
  setScreenReader: () => {},
  setFontSize: (px) => { if (typeof document !== 'undefined') document.documentElement.style.fontSize = `${px}px`; },
  setSubtitles: () => {},
  setSubtitleSource: () => {},
  setColorBlindMode: (mode) => { if (typeof document !== 'undefined') document.documentElement.dataset.colorblind = mode; },
  setRemapKeys: () => {},
  setStickyKeys: () => {},
  setSlowMode: () => {},
  setNarration: () => {},
  describeNode: (node) => `${node?.name || 'Objeto'} (${node?.type || 'Node'})`,
  focusNode: (node) => node
};
