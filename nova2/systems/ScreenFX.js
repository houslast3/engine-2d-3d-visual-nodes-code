// file: engine/systems/ScreenFX.js
// Controles de tela e efeitos pós-processamento (itens 831–860).

export const Screen = {
  _quality: 'high', _vsync: true, _maxFps: 60, _filters: {},
  getWidth: () => (typeof window !== 'undefined' ? window.innerWidth : 1280),
  getHeight: () => (typeof window !== 'undefined' ? window.innerHeight : 720),
  getAspect: () => Screen.getWidth() / Math.max(1, Screen.getHeight()),
  setResolution: (w, h) => ({ w, h }),
  setFullscreen: (b) => typeof document !== 'undefined' && (b ? document.documentElement.requestFullscreen?.() : document.exitFullscreen?.()),
  setQuality: (lvl) => { Screen._quality = lvl; },
  setVSync: (b) => { Screen._vsync = Boolean(b); },
  setMaxFPS: (n) => { Screen._maxFps = n; },
  setLetterbox: () => {},
  setSafezone: () => {},
  captureFrame: () => null,
  record: (dur) => ({ dur, started: true }),
  recordGIF: (dur) => ({ dur, format: 'gif' }),
  takeScreenshot: () => null,
  drawOverlay: (fn) => fn?.(),
  setCursor: (type) => { if (typeof document !== 'undefined') document.body.style.cursor = type; },
  hideCursor: () => Screen.setCursor('none'),
  showCursor: () => Screen.setCursor('default'),
  setBrightness: (v) => { Screen._filters.brightness = v; },
  setGamma: (v) => { Screen._filters.gamma = v; },
  setExposure: (v) => { Screen._filters.exposure = v; },
  setContrast: (v) => { Screen._filters.contrast = v; },
  setSaturation: (v) => { Screen._filters.saturation = v; },
  setHue: (v) => { Screen._filters.hue = v; },
  setInvert: (v) => { Screen._filters.invert = Boolean(v); },
  setSepia: (v) => { Screen._filters.sepia = Boolean(v); },
  setGrayscale: (v) => { Screen._filters.grayscale = Boolean(v); },
  setBlur: (v) => { Screen._filters.blur = v; },
  setSharpen: (v) => { Screen._filters.sharpen = v; },
  setSharpen2: (v) => { Screen._filters.sharpen2 = v; }
};

export default Screen;
