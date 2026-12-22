// file: engine/render/PostProcessing.js
// Pipeline de pós-processamento (bloom, vignette, tone mapping, color grade, fxaa).
// Inclui isolamento completo de estado WebGL para evitar tela preta.

import { Framebuffer } from './Framebuffer.js';
import { ShaderLib } from './ShaderLib.js';

export class PostProcessing {
  constructor(gl = null, width = 800, height = 600) {
    this.gl = gl;
    // Desabilitado por padrão até que o FBO seja validado; ativável pelo botão PostFX
    this.enabled = false;
    this.params = {
      bloom: 0.35,
      bloomThreshold: 0.4,
      vignette: 0.35,
      fxaa: true,
      toneMapping: 'aces',
      exposure: 1.15,
      contrast: 1.05,
      saturation: 1.12,
      invert: 0,
      grayscale: 0
    };
    this.fbo = gl ? new Framebuffer(gl, width, height) : null;
    this._quadBuffer = null;
    this._fboValid = false;
    if (gl) {
      this._initQuad();
      this._validateFBO();
    }
  }

  _initQuad() {
    const gl = this.gl;
    this._quadBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this._quadBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  }

  _validateFBO() {
    const gl = this.gl;
    if (!gl || !this.fbo?.fbo) { this._fboValid = false; return false; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo.fbo);
    const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this._fboValid = status === gl.FRAMEBUFFER_COMPLETE;
    return this._fboValid;
  }

  resize(w, h) {
    if (this.fbo) {
      this.fbo.resize(w, h);
      this._validateFBO();
    }
  }

  bloom(intensity = 0.45, threshold = 0.35) {
    this.params.bloom = intensity;
    this.params.bloomThreshold = threshold;
    return this;
  }

  vignette(strength = 0.35) {
    this.params.vignette = strength;
    return this;
  }

  fxaa(on = true) { this.params.fxaa = Boolean(on); return this; }
  toneMapping(mode = 'aces') { this.params.toneMapping = mode; return this; }
  colorGrade(p = {}) { Object.assign(this.params, p); return this; }

  beginCapture() {
    if (!this.enabled || !this.fbo || !this._fboValid) return false;
    this.fbo.bind();
    return true;
  }

  endAndBlit(width, height) {
    const gl = this.gl;
    if (!gl || !this.fbo || !this._quadBuffer) return;
    this.fbo.unbind();
    gl.viewport(0, 0, width, height);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);

    // Desativa atributos extras deixados pelo passe 3D (evita draw inválido / tela preta)
    const maxAttribs = gl.getParameter(gl.MAX_VERTEX_ATTRIBS) || 8;
    for (let i = 0; i < Math.min(8, maxAttribs); i++) gl.disableVertexAttribArray(i);

    let prog;
    try {
      prog = ShaderLib.getCompiled(gl, 'post');
    } catch {
      this.enabled = false;
      gl.enable(gl.DEPTH_TEST);
      return;
    }

    ShaderLib.use(prog);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.fbo.texture);
    const uScene = gl.getUniformLocation(prog.program, 'uScene');
    if (uScene) gl.uniform1i(uScene, 0);

    ShaderLib.setUniform('uBloom', this.params.bloom);
    ShaderLib.setUniform('uVignette', this.params.vignette);
    ShaderLib.setUniform('uExposure', this.params.exposure);
    ShaderLib.setUniform('uContrast', this.params.contrast);
    ShaderLib.setUniform('uSaturation', this.params.saturation);
    ShaderLib.setUniform('uInvert', this.params.invert);
    ShaderLib.setUniform('uGrayscale', this.params.grayscale);
    ShaderLib.setUniform('uTexelSize', [1 / Math.max(1, width), 1 / Math.max(1, height)]);

    const loc = gl.getAttribLocation(prog.program, 'aPos');
    if (loc >= 0) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this._quadBuffer);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.disableVertexAttribArray(loc);
    }

    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
  }

  dispose() {
    if (this.fbo) this.fbo.dispose();
    if (this.gl && this._quadBuffer) this.gl.deleteBuffer(this._quadBuffer);
  }
}

export default PostProcessing;
