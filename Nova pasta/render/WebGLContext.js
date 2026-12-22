// file: engine/render/WebGLContext.js
// Inicialização segura de WebGL2 com fallback automático para WebGL1.

export class WebGLContext {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {object} [options]
   */
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.version = 0;
    this.gl = null;
    if (!canvas || typeof canvas.getContext !== 'function') return;
    const attrs = {
      antialias: options.antialias ?? true,
      alpha: options.alpha ?? false,
      depth: true,
      stencil: false,
      preserveDrawingBuffer: options.preserveDrawingBuffer ?? true,
      powerPreference: 'high-performance'
    };
    this.gl = canvas.getContext('webgl2', attrs);
    if (this.gl) {
      this.version = 2;
    } else {
      this.gl = canvas.getContext('webgl', attrs) || canvas.getContext('experimental-webgl', attrs);
      this.version = this.gl ? 1 : 0;
    }
    if (this.gl) {
      this.gl.enable(this.gl.DEPTH_TEST);
      this.gl.depthFunc(this.gl.LEQUAL);
      this.gl.enable(this.gl.CULL_FACE);
      this.gl.cullFace(this.gl.BACK);
    }
  }

  isSupported() { return Boolean(this.gl); }
}

export default WebGLContext;
