// file: engine/render/ShadowSystem.js
// Configuração de shadow maps / CSM (itens 261–265).

export class ShadowSystem {
  constructor() {
    this.enabled = true;
    this.resolution = 1024;
    this.cascades = 2;
    this.bias = 0.002;
    this.normalBias = 0.02;
  }

  setResolution(r) { this.resolution = r; return this; }
  setCascades(n) { this.cascades = n; return this; }
  setBias(b) { this.bias = b; return this; }
  setNormalBias(b) { this.normalBias = b; return this; }
  enable(bool) { this.enabled = Boolean(bool); return this; }
}

export default ShadowSystem;
