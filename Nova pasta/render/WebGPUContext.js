// file: engine/render/WebGPUContext.js
// Fallback/detecção opcional para WebGPU.

export class WebGPUContext {
  constructor() {
    this.adapter = null;
    this.device = null;
    this.supported = typeof navigator !== 'undefined' && 'gpu' in navigator;
  }

  async init() {
    if (!this.supported) return false;
    try {
      this.adapter = await navigator.gpu.requestAdapter();
      if (!this.adapter) return false;
      this.device = await this.adapter.requestDevice();
      return Boolean(this.device);
    } catch {
      return false;
    }
  }
}

export default WebGPUContext;
